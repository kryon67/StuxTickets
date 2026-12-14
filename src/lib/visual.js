// Stux: estado global del feed "Visual" (en memoria). Lo que se envia desde /visual
// lo reciben todos los clientes del hub que consultan /api/visual/feed.
const { timingSafeEqual } = require('crypto');

const LIMITS = { title: 80, text: 400, minSeconds: 1, maxSeconds: 60, defaultSeconds: 8 };

let rev = Date.now(); // sube con cada envio o limpieza; los clientes solo comparan igualdad
let current = null; // { title, text, color, duration, expiresAt }

const attempts = new Map(); // ip -> { count, resetAt }

function clean(value, max) {
	if (typeof value !== 'string') return '';
	// quita caracteres de control salvo salto de linea
	return [...value.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim()].slice(0, max).join('');
}

function keyOk(provided) {
	const expected = process.env.VISUAL_KEY;
	if (!expected || typeof provided !== 'string') return false;
	const a = Buffer.from(provided);
	const b = Buffer.from(expected);
	return a.length === b.length && timingSafeEqual(a, b);
}

// limita intentos fallidos de clave: 10 por minuto por IP
function tooManyFailures(ip) {
	const now = Date.now();
	const entry = attempts.get(ip);
	if (!entry || entry.resetAt < now) return false;
	return entry.count >= 10;
}
function recordFailure(ip) {
	const now = Date.now();
	const entry = attempts.get(ip);
	if (!entry || entry.resetAt < now) attempts.set(ip, { count: 1, resetAt: now + 60_000 });
	else entry.count++;
}

function snapshot() {
	const now = Date.now();
	if (current && current.expiresAt > now) {
		return {
			rev,
			visual: {
				color: current.color,
				duration: current.duration,
				remaining: Math.max(1, Math.ceil((current.expiresAt - now) / 1000)),
				text: current.text,
				title: current.title,
			},
		};
	}
	return { rev, visual: null };
}

// ---- presencia: quien tiene el hub ejecutado (consulta el feed cada pocos segundos) ----
const ONLINE_WINDOW_MS = 15_000;
const MAX_PRESENCE = 5000;
const presence = new Map(); // userId -> { name, placeId, firstSeen, lastSeen }

function touch(query) {
	if (!query || typeof query !== 'object') return;
	const id = String(query.u || '');
	const name = String(query.n || '');
	if (!/^\d{1,12}$/.test(id) || !/^[A-Za-z0-9_]{3,20}$/.test(name)) return;
	const placeId = /^\d{1,15}$/.test(String(query.g || '')) ? String(query.g) : '';
	const now = Date.now();
	const entry = presence.get(id);
	if (entry) {
		entry.name = name;
		entry.placeId = placeId;
		entry.lastSeen = now;
		return;
	}
	if (presence.size >= MAX_PRESENCE) prune(now, 0);
	if (presence.size >= MAX_PRESENCE) return;
	presence.set(id, { firstSeen: now, lastSeen: now, name, placeId });
}

function prune(now, maxAgeMs) {
	for (const [id, e] of presence) if (now - e.lastSeen > maxAgeMs) presence.delete(id);
}

function online() {
	const now = Date.now();
	prune(now, 60 * 60 * 1000);
	const users = [];
	for (const [id, e] of presence) {
		if (now - e.lastSeen <= ONLINE_WINDOW_MS) {
			users.push({ id, name: e.name, placeId: e.placeId, since: e.firstSeen });
		}
	}
	users.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
	return { count: users.length, users };
}

// ---- poses visuales: los que tienen el hub se ven entre si en su posicion "visual" ----
const POSE_TTL_MS = 3000;
const MAX_POSES = 2000;
const poses = new Map(); // userId -> { job, active, p, r, at }

function num(v, max) {
	return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max;
}

// Guarda la pose de quien llama y devuelve las poses activas de los demas en su mismo servidor de Roblox.
function pose(body) {
	if (!body || typeof body !== 'object') return { error: 'bad body' };
	const id = String(body.u || '');
	const job = String(body.j || '');
	if (!/^\d{1,12}$/.test(id) || !/^[A-Za-z0-9-]{1,64}$/.test(job)) return { error: 'bad id' };
	touch({ g: body.g, n: body.n, u: id });
	const now = Date.now();
	const active = body.a === true && Array.isArray(body.p) && body.p.length === 3
		&& body.p.every(v => num(v, 1e5)) && num(body.r, 10);
	const prev = poses.get(id);
	if (active) {
		if (!prev && poses.size >= MAX_POSES) for (const [uid, e] of poses) if (now - e.at > POSE_TTL_MS) poses.delete(uid);
		if (prev || poses.size < MAX_POSES) poses.set(id, { active: true, at: now, job, p: body.p, r: body.r });
	} else if (prev) {
		poses.delete(id);
	}
	const out = [];
	for (const [uid, e] of poses) {
		const age = now - e.at;
		if (age > POSE_TTL_MS) { poses.delete(uid); continue; }
		if (uid !== id && e.job === job) out.push({ age, p: e.p, r: e.r, u: uid });
	}
	return { poses: out, steals: stealsFor(job) };
}

// ---- eventos "steal": se guardan ~30 s agrupados por jobId y se devuelven junto a las poses ----
const STEAL_TTL_MS = 30_000;
const MAX_STEALS_PER_JOB = 200;
const MAX_STEAL_JOBS = 2000;
const stealsByJob = new Map(); // jobId -> [{ ...ev, at }]
const stealRate = new Map(); // userId -> { count, resetAt }

function str(v, max) {
	return typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '';
}

function pruneSteals(job) {
	const now = Date.now();
	const list = (stealsByJob.get(job) || []).filter(e => now - e.at < STEAL_TTL_MS);
	if (list.length) stealsByJob.set(job, list);
	else stealsByJob.delete(job);
	return list;
}

function stealsFor(job) {
	const now = Date.now();
	return pruneSteals(job).map(({ at, ...ev }) => ({ ...ev, age: now - at }));
}

// Guarda un evento steal. Devuelve { ok: true } o { error }.
function steal(body) {
	const b = body && typeof body === 'object' ? body : null;
	if (!b || !b.id || !b.j || !Number.isFinite(Number(b.u)) || !Number.isFinite(Number(b.v))) return { error: 'bad body' };
	const job = str(b.j, 64);
	if (!/^[A-Za-z0-9-]{1,64}$/.test(job)) return { error: 'bad job' };
	const now = Date.now();
	// limite por emisor: 60 eventos por minuto
	const uid = String(Number(b.u));
	const rate = stealRate.get(uid);
	if (!rate || rate.resetAt < now) {
		if (stealRate.size >= 5000) for (const [k, r] of stealRate) if (r.resetAt < now) stealRate.delete(k);
		stealRate.set(uid, { count: 1, resetAt: now + 60_000 });
	} else if (++rate.count > 60) return { error: 'rate' };

	const ev = {
		id: str(b.id, 64), u: Number(b.u), n: str(b.n, 40), d: str(b.d, 40),
		j: job, g: str(b.g, 20), v: Number(b.v), vp: str(b.vp, 256), vs: str(b.vs, 256),
		tp: str(b.tp, 256), ts: str(b.ts, 256), an: str(b.an, 64),
		mu: str(b.mu || 'None', 32), tr: Array.isArray(b.tr) ? b.tr.slice(0, 12).map(x => str(x, 64)) : [],
		gn: Number(b.gn) || 0, pr: Number(b.pr) || 0, ra: str(b.ra, 32), at: now,
	};
	if (!stealsByJob.has(job) && stealsByJob.size >= MAX_STEAL_JOBS) {
		for (const k of [...stealsByJob.keys()]) pruneSteals(k);
		if (stealsByJob.size >= MAX_STEAL_JOBS) return { error: 'full' };
	}
	const list = pruneSteals(job);
	if (!list.some(e => e.id === ev.id)) {
		if (list.length >= MAX_STEALS_PER_JOB) list.shift();
		list.push(ev);
	}
	stealsByJob.set(job, list);
	return { ok: true };
}

function send(body) {
	const title = clean(body.title, LIMITS.title);
	const text = clean(body.text, LIMITS.text);
	if (!title && !text) return { error: 'Escribe un titulo o un mensaje.' };
	let color = typeof body.color === 'string' ? body.color.trim() : '';
	if (!/^#[0-9a-fA-F]{6}$/.test(color)) color = '#40E0D0';
	let duration = Number(body.duration);
	if (!Number.isFinite(duration)) duration = LIMITS.defaultSeconds;
	duration = Math.min(LIMITS.maxSeconds, Math.max(LIMITS.minSeconds, Math.round(duration)));
	current = { color, duration, expiresAt: Date.now() + duration * 1000, text, title };
	rev = Math.max(rev + 1, Date.now());
	return { ok: true, ...snapshot() };
}

function clear() {
	current = null;
	rev = Math.max(rev + 1, Date.now());
	return { ok: true, ...snapshot() };
}

module.exports = { clear, keyOk, online, pose, recordFailure, send, snapshot, steal, tooManyFailures, touch };
