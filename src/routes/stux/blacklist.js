// Stux: page to manage the ticket blacklist (users that cannot open tickets)
const PAGE = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Blacklist · Stux Tickets</title>
<style>
	:root { --bg:#0b1114; --panel:#121c21; --inset:#18262c; --line:#24363d; --text:#e3f2f0; --dim:#8fa8a6; --accent:#40E0D0; --accent2:#8c64dc; }
	* { box-sizing: border-box; }
	body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
	header { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-bottom: 1px solid var(--line); background: var(--panel); }
	header a { color: var(--dim); text-decoration: none; font-size: 14px; }
	header h1 { font-size: 17px; margin: 0; flex: 1; background: linear-gradient(90deg, var(--accent), var(--accent2)); -webkit-background-clip: text; background-clip: text; color: transparent; }
	main { max-width: 640px; margin: 0 auto; padding: 18px; }
	.card { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 16px; margin-bottom: 16px; }
	.card h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: var(--dim); margin: 0 0 12px; }
	label { display: block; font-size: 13px; color: var(--dim); margin-bottom: 6px; }
	.row { display: flex; gap: 10px; }
	input[type=text] { flex: 1; min-width: 0; background: var(--inset); color: var(--text); border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; font: inherit; }
	input:focus { outline: 2px solid var(--accent); outline-offset: -1px; }
	button { font: inherit; font-weight: 600; border: 0; border-radius: 8px; padding: 10px 16px; cursor: pointer; }
	.add { background: linear-gradient(90deg, var(--accent), var(--accent2)); color: #071012; }
	.del { background: var(--inset); color: #e6505a; border: 1px solid var(--line); padding: 7px 12px; }
	button:disabled { opacity: .55; cursor: default; }
	.hint { font-size: 12px; color: var(--dim); margin-top: 6px; }
	.status { font-size: 14px; margin-top: 10px; min-height: 20px; }
	.status.ok { color: #40dc78; } .status.err { color: #e6505a; }
	.user { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid var(--line); }
	.user:first-of-type { border-top: 0; }
	.user img { width: 40px; height: 40px; border-radius: 50%; background: var(--inset); }
	.user .info { flex: 1; min-width: 0; }
	.user .name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.user .id { font-size: 12px; color: var(--dim); }
	.empty { color: var(--dim); text-align: center; padding: 14px 0; }
	.login { text-align: center; padding: 60px 20px; }
	.login a { display: inline-block; margin-top: 14px; background: linear-gradient(90deg, var(--accent), var(--accent2)); color: #071012; font-weight: 700; padding: 12px 22px; border-radius: 8px; text-decoration: none; }
</style>
</head>
<body>
<header>
	<a id="back" href="/">← Volver</a>
	<h1>🚫 Blacklist de tickets</h1>
</header>
<div id="app"><p class="login">Cargando…</p></div>
<script>
const q = new URLSearchParams(location.search);
const guild = q.get('guild');
const app = document.getElementById('app');
const api = '/api/admin/guilds/' + guild + '/blacklist';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let data = null;
let message = null;

function needLogin(msg) {
	const back = location.pathname + location.search;
	app.innerHTML = '<div class="login"><p>' + esc(msg) + '</p><a href="/auth/login?role=admin&r=' + encodeURIComponent(back) + '">Iniciar sesión con Discord</a></div>';
}

async function call(method, body) {
	const res = await fetch(api, {
		body: body ? JSON.stringify(body) : undefined,
		credentials: 'include',
		headers: { 'Content-Type': 'application/json' },
		method,
	});
	if (res.status === 401) { needLogin('Necesitas iniciar sesión como administrador.'); throw new Error('login'); }
	if (res.status === 403) { needLogin('No eres administrador de este servidor.'); throw new Error('login'); }
	const out = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(out.message || ('Error ' + res.status));
	return out;
}

function render() {
	document.getElementById('back').href = '/settings/' + guild;
	const rows = data.users.length
		? data.users.map(u => '<div class="user"><img src="' + esc(u.avatar || '') + '" alt=""><div class="info"><div class="name">' + esc(u.name) + '</div><div class="id">' + esc(u.id) + '</div></div><button class="del" data-id="' + esc(u.id) + '">Quitar</button></div>').join('')
		: '<div class="empty">No hay usuarios en la blacklist.</div>';
	app.innerHTML = '<main>'
		+ '<div class="card"><h2>Agregar usuario</h2><label for="uid">ID del usuario</label>'
		+ '<div class="row"><input type="text" id="uid" inputmode="numeric" placeholder="123456789012345678"><button class="add" id="add">Blacklist</button></div>'
		+ '<div class="hint">Discord → Ajustes → Avanzado → Modo desarrollador, luego clic derecho al usuario → Copiar ID. También puedes usar <b>ti blacklist @usuario</b> en el servidor.</div>'
		+ '<div class="status" id="status"></div></div>'
		+ '<div class="card"><h2>Usuarios en la blacklist (' + data.users.length + ')</h2>' + rows + '</div></main>';
	const status = document.getElementById('status');
	if (message) { status.className = 'status ' + message.cls; status.textContent = message.text; message = null; }
	document.getElementById('add').onclick = async () => {
		const input = document.getElementById('uid');
		const btn = document.getElementById('add');
		btn.disabled = true;
		try {
			data = await call('POST', { user: input.value.trim() });
			message = { cls: 'ok', text: '✅ Usuario agregado.' };
			render();
		} catch (err) {
			if (err.message !== 'login') { status.className = 'status err'; status.textContent = '❌ ' + err.message; btn.disabled = false; }
		}
	};
	document.getElementById('uid').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('add').click(); });
	document.querySelectorAll('.del').forEach(b => b.onclick = async () => {
		b.disabled = true;
		try {
			data = await call('DELETE', { user: b.dataset.id });
			message = { cls: 'ok', text: '✅ Usuario quitado.' };
			render();
		} catch (err) {
			if (err.message !== 'login') { status.className = 'status err'; status.textContent = '❌ ' + err.message; b.disabled = false; }
		}
	});
}

(async () => {
	if (!guild) { app.innerHTML = '<p class="login">Abre esta página desde la configuración del servidor.</p>'; return; }
	try {
		data = await call('GET');
		render();
	} catch (err) {
		if (err.message !== 'login') app.innerHTML = '<p class="login">' + esc(err.message) + '</p>';
	}
})();
</script>
</body>
</html>`;

module.exports.get = () => ({
	handler: async (req, res) => res.type('text/html; charset=utf-8').send(PAGE),
});
