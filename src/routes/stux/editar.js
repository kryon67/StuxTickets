// Stux: page to edit the ticket opening message with a live Discord-style preview
const PAGE = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Editar mensaje del ticket · Stux Tickets</title>
<style>
	:root {
		--bg: #0b1114; --panel: #121c21; --inset: #18262c; --line: #24363d;
		--text: #e3f2f0; --dim: #8fa8a6; --accent: #40E0D0; --accent2: #8c64dc;
		--dc-bg: #313338; --dc-embed: #2b2d31; --dc-text: #dbdee1; --dc-dim: #949ba4;
	}
	* { box-sizing: border-box; }
	body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
	header { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-bottom: 1px solid var(--line); background: var(--panel); position: sticky; top: 0; z-index: 2; }
	header a { color: var(--dim); text-decoration: none; font-size: 14px; }
	header h1 { font-size: 17px; margin: 0; flex: 1; background: linear-gradient(90deg, var(--accent), var(--accent2)); -webkit-background-clip: text; background-clip: text; color: transparent; }
	main { max-width: 1100px; margin: 0 auto; padding: 18px; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 18px; }
	@media (max-width: 820px) { main { grid-template-columns: 1fr; } .preview-wrap { order: -1; } }
	.card { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 16px; }
	.card h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: var(--dim); margin: 0 0 12px; }
	label { display: block; font-size: 13px; color: var(--dim); margin: 14px 0 6px; }
	label:first-of-type { margin-top: 0; }
	input[type=text], textarea, select { width: 100%; background: var(--inset); color: var(--text); border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; font: inherit; }
	textarea { min-height: 150px; resize: vertical; }
	input:focus, textarea:focus, select:focus { outline: 2px solid var(--accent); outline-offset: -1px; }
	.hint { font-size: 12px; color: var(--dim); margin-top: 6px; }
	.hint code { background: var(--inset); padding: 1px 5px; border-radius: 4px; color: var(--accent); cursor: pointer; }
	.row { display: flex; gap: 10px; align-items: center; }
	.row input[type=color] { width: 46px; height: 42px; border: 1px solid var(--line); border-radius: 8px; background: var(--inset); padding: 3px; cursor: pointer; }
	.actions { display: flex; gap: 10px; margin-top: 18px; flex-wrap: wrap; }
	button { font: inherit; font-weight: 600; border: 0; border-radius: 8px; padding: 10px 18px; cursor: pointer; }
	.save { background: linear-gradient(90deg, var(--accent), var(--accent2)); color: #071012; }
	.ghost { background: var(--inset); color: var(--text); border: 1px solid var(--line); }
	button:disabled { opacity: .55; cursor: default; }
	.status { font-size: 14px; margin-top: 12px; min-height: 20px; }
	.status.ok { color: #40dc78; } .status.err { color: #e6505a; }
	.preview-wrap { position: sticky; top: 74px; align-self: start; }
	/* Discord look */
	.dc { background: var(--dc-bg); border-radius: 10px; padding: 16px 14px; color: var(--dc-text); font-family: "gg sans", "Noto Sans", system-ui, sans-serif; }
	.msg { display: flex; gap: 14px; }
	.avatar { width: 40px; height: 40px; border-radius: 50%; flex: none; background: #5865f2 center/cover; }
	.who { font-weight: 600; color: #f2f3f5; }
	.tag { background: #5865f2; color: #fff; font-size: 10px; font-weight: 700; padding: 1px 4px; border-radius: 3px; margin-left: 4px; vertical-align: 2px; }
	.time { color: var(--dc-dim); font-size: 12px; margin-left: 6px; }
	.content { margin: 2px 0 6px; }
	.mention { background: rgba(88,101,242,.3); color: #c9cdfb; border-radius: 3px; padding: 0 2px; font-weight: 500; }
	.embed { background: var(--dc-embed); border-left: 4px solid var(--accent); border-radius: 4px; padding: 10px 14px 14px 12px; max-width: 470px; }
	.e-author { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; margin-bottom: 6px; }
	.e-author i { width: 24px; height: 24px; border-radius: 50%; background: #747f8d; display: inline-block; }
	.e-title { font-weight: 700; font-size: 16px; color: #f2f3f5; margin-bottom: 6px; word-wrap: break-word; }
	.e-desc { font-size: 14px; white-space: pre-wrap; word-wrap: break-word; }
	.e-img { margin-top: 12px; max-width: 100%; border-radius: 4px; display: none; }
	.e-foot { display: flex; align-items: center; gap: 8px; margin-top: 10px; font-size: 12px; color: var(--dc-dim); }
	.e-foot img { width: 20px; height: 20px; border-radius: 50%; }
	.btns { display: flex; gap: 8px; margin-top: 8px; flex-wrap: wrap; }
	.dbtn { color: #fff; font-size: 14px; font-weight: 500; padding: 7px 16px; border-radius: 4px; }
	.dbtn.blue { background: #5865f2; } .dbtn.red { background: #da373c; }
	.e-desc h1, .e-desc h2, .e-desc h3 { margin: 4px 0; color: #f2f3f5; }
	.e-desc h1 { font-size: 20px; } .e-desc h2 { font-size: 18px; } .e-desc h3 { font-size: 16px; }
	.e-desc code { background: #1e1f22; padding: 1px 4px; border-radius: 3px; font-size: 13px; }
	.e-desc a { color: #00a8fc; }
	.login { text-align: center; padding: 60px 20px; }
	.login a { display: inline-block; margin-top: 14px; background: linear-gradient(90deg, var(--accent), var(--accent2)); color: #071012; font-weight: 700; padding: 12px 22px; border-radius: 8px; text-decoration: none; }
</style>
</head>
<body>
<header>
	<a id="back" href="/">← Volver</a>
	<h1>🎫 Mensaje al abrir ticket</h1>
</header>
<div id="app"><p class="login">Cargando…</p></div>

<template id="editor">
<main>
	<section class="card">
		<h2>Editar</h2>
		<label for="cat">Categoría</label>
		<select id="cat"></select>

		<label for="title">Título</label>
		<input id="title" type="text" maxlength="200" placeholder="🎫 Ticket #{num}">
		<div class="hint">Toca para agregar: <code data-add="{num}">{num}</code> número del ticket · <code data-add="{user}">{user}</code> nombre de quien lo abrió</div>

		<label for="text">Mensaje</label>
		<textarea id="text" maxlength="3900"></textarea>
		<div class="hint"><code data-add="{user}" data-to="text">{user}</code> menciona a la persona · <b>**negrita**</b> · <i>*cursiva*</i> · <code data-add="# " data-to="text"># </code> título grande</div>

		<label for="colourText">Color de la barra</label>
		<div class="row">
			<input id="colourPick" type="color" value="#40E0D0">
			<input id="colourText" type="text" maxlength="7" placeholder="#40E0D0 (vacío = color del servidor)">
		</div>

		<label for="image">Imagen (link)</label>
		<input id="image" type="text" placeholder="https://… (vacío = sin imagen)">

		<div class="actions">
			<button class="save" id="save">Guardar</button>
			<button class="ghost" id="reset">Deshacer cambios</button>
		</div>
		<div class="status" id="status"></div>
		<div class="hint">Los cambios salen en los tickets nuevos, no en los que ya están abiertos.</div>
	</section>

	<section class="preview-wrap">
		<div class="card">
			<h2>Vista previa</h2>
			<div class="dc">
				<div class="msg">
					<div class="avatar" id="botAvatar"></div>
					<div style="min-width:0;flex:1">
						<div><span class="who" id="botName">Stux Tickets</span><span class="tag">APP</span><span class="time">Hoy</span></div>
						<div class="content"><span class="mention">@Usuario</span> ha creado un nuevo ticket</div>
						<div class="embed" id="embed">
							<div class="e-author"><i></i><span>Usuario</span></div>
							<div class="e-title" id="pTitle"></div>
							<div class="e-desc" id="pText"></div>
							<img class="e-img" id="pImg" alt="">
							<div class="e-foot" id="pFoot"><img id="pFootIcon" alt=""><span id="pFootText"></span></div>
						</div>
						<div class="btns">
							<span class="dbtn blue">🙋 Claim Ticket</span>
							<span class="dbtn red">🔒 Close Ticket</span>
						</div>
					</div>
				</div>
			</div>
		</div>
	</section>
</main>
</template>

<script>
const q = new URLSearchParams(location.search);
const guild = q.get('guild');
let category = q.get('category');
const app = document.getElementById('app');
let data = null;

const api = () => '/api/admin/guilds/' + guild + '/categories/' + category + '/opening';
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Tiny Discord markdown: headings, bold, italic, underline, strike, code, links, mentions
function md(s) {
	s = esc(s);
	s = s.replace(/\`([^\`]+)\`/g, '<code>$1</code>');
	s = s.replace(/^### (.*)$/gm, '<h3>$1</h3>').replace(/^## (.*)$/gm, '<h2>$1</h2>').replace(/^# (.*)$/gm, '<h1>$1</h1>');
	s = s.replace(/\\*\\*(.+?)\\*\\*/g, '<b>$1</b>').replace(/__(.+?)__/g, '<u>$1</u>');
	s = s.replace(/\\*(.+?)\\*/g, '<i>$1</i>').replace(/~~(.+?)~~/g, '<s>$1</s>');
	s = s.replace(/\\[([^\\]]+)\\]\\((https?:[^)\\s]+)\\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
	s = s.replace(/\\{+\\s?(user)?name\\s?\\}+/gi, '<span class="mention">@Usuario</span>');
	s = s.replace(/\\{+\\s?num(ber)?\\s?\\}+/gi, '5');
	return s.replace(/<\\/h(\\d)>\\n/g, '</h$1>');
}

function needLogin(msg) {
	const back = location.pathname + location.search;
	app.innerHTML = '<div class="login"><p>' + esc(msg) + '</p><a href="/auth/login?role=admin&r=' + encodeURIComponent(back) + '">Iniciar sesión con Discord</a></div>';
}

async function load() {
	if (!guild || !category) {
		app.innerHTML = '<p class="login">Abre esta página desde la configuración de una categoría.</p>';
		return;
	}
	let res;
	try {
		res = await fetch(api(), { credentials: 'include' });
	} catch {
		app.innerHTML = '<p class="login">No se pudo conectar.</p>';
		return;
	}
	if (res.status === 401) return needLogin('Necesitas iniciar sesión como administrador.');
	if (res.status === 403) return needLogin('No eres administrador de este servidor.');
	if (!res.ok) {
		app.innerHTML = '<p class="login">Error ' + res.status + '</p>';
		return;
	}
	data = await res.json();
	render();
}

function render() {
	app.innerHTML = '';
	app.appendChild(document.getElementById('editor').content.cloneNode(true));
	document.getElementById('back').href = '/settings/' + guild + '/categories/' + category;
	const $ = id => document.getElementById(id);

	const sel = $('cat');
	for (const c of data.categories) {
		const o = document.createElement('option');
		o.value = c.id;
		o.textContent = (c.emoji ? c.emoji + ' ' : '') + c.name;
		if (String(c.id) === String(category)) o.selected = true;
		sel.appendChild(o);
	}
	sel.onchange = () => {
		category = sel.value;
		history.replaceState(null, '', '?guild=' + guild + '&category=' + category);
		load();
	};

	$('botAvatar').style.backgroundImage = 'url("' + data.bot.avatar + '")';
	$('botName').textContent = data.bot.name;

	const fill = () => {
		$('title').value = data.title || '';
		$('text').value = data.text || '';
		$('colourText').value = data.colour || '';
		$('colourPick').value = data.colour || data.guildColour || '#40E0D0';
		$('image').value = data.image || '';
		update();
	};

	function update() {
		const t = $('title').value || '🎫 Ticket #{num}';
		$('pTitle').textContent = t.replace(/\\{+\\s?num(ber)?\\s?\\}+/gi, '5').replace(/\\{+\\s?(user)?name\\s?\\}+/gi, 'Usuario');
		$('pText').innerHTML = md($('text').value);
		const c = $('colourText').value.trim();
		$('embed').style.borderLeftColor = /^#?[0-9a-f]{6}$/i.test(c) ? (c[0] === '#' ? c : '#' + c) : (data.guildColour || '#40E0D0');
		const img = $('image').value.trim();
		const pImg = $('pImg');
		if (/^https?:\\/\\//i.test(img)) { pImg.src = img; pImg.style.display = 'block'; } else { pImg.style.display = 'none'; }
		$('pFoot').style.display = data.footer ? 'flex' : 'none';
		$('pFootText').textContent = data.footer || '';
		if (data.guild.icon) $('pFootIcon').src = data.guild.icon; else $('pFootIcon').style.display = 'none';
	}

	for (const id of ['title', 'text', 'colourText', 'image']) $(id).addEventListener('input', update);
	$('colourPick').addEventListener('input', e => { $('colourText').value = e.target.value.toUpperCase(); update(); });

	// Click a {code} hint to insert it
	document.querySelectorAll('[data-add]').forEach(el => el.addEventListener('click', () => {
		const field = $(el.dataset.to || 'title');
		const pos = field.selectionStart ?? field.value.length;
		field.value = field.value.slice(0, pos) + el.dataset.add + field.value.slice(pos);
		field.focus();
		update();
	}));

	$('reset').onclick = fill;
	$('save').onclick = async () => {
		const status = $('status');
		const btn = $('save');
		btn.disabled = true;
		status.className = 'status';
		status.textContent = 'Guardando…';
		try {
			const res = await fetch(api(), {
				body: JSON.stringify({
					colour: $('colourText').value.trim(),
					image: $('image').value.trim(),
					text: $('text').value,
					title: $('title').value.trim(),
				}),
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' },
				method: 'PATCH',
			});
			const out = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(out.message || ('Error ' + res.status));
			data.title = $('title').value.trim() || null;
			data.text = $('text').value;
			data.colour = $('colourText').value.trim() || null;
			data.image = $('image').value.trim() || null;
			status.className = 'status ok';
			status.textContent = '✅ Guardado. Abre un ticket nuevo para verlo.';
		} catch (err) {
			status.className = 'status err';
			status.textContent = '❌ ' + err.message;
		} finally {
			btn.disabled = false;
		}
	};
	fill();
}

load();
</script>
</body>
</html>`;

module.exports.get = () => ({
	handler: async (req, res) => res.type('text/html; charset=utf-8').send(PAGE),
});
