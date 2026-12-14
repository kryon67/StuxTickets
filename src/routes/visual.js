// Stux: panel "Visual". Desde aqui se envia contenido que ven a la vez todos los que
// tienen el hub ejecutado (lo reciben desde /api/visual/feed). Solo se envia con la clave VISUAL_KEY.
const PAGE = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Visual · Stux Tickets</title>
<style>
	:root { --bg:#0b1114; --panel:#121c21; --inset:#18262c; --line:#24363d; --text:#e3f2f0; --dim:#8fa8a6; --accent:#40E0D0; --accent2:#8c64dc; }
	* { box-sizing: border-box; }
	body { margin: 0; min-height: 100vh; background: var(--bg); color: var(--text); font: 15px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
	header { padding: 14px 18px; border-bottom: 1px solid var(--line); background: var(--panel); }
	header h1 { font-size: 17px; margin: 0; background: linear-gradient(90deg, var(--accent), var(--accent2)); -webkit-background-clip: text; background-clip: text; color: transparent; }
	main { max-width: 560px; margin: 0 auto; padding: 18px; }
	.card { background: var(--panel); border: 1px solid var(--line); border-radius: 14px; padding: 18px; margin-bottom: 16px; }
	.card h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: var(--dim); margin: 0 0 12px; }
	.clock { text-align: center; }
	#time { font-size: 48px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: .02em; background: linear-gradient(90deg, var(--accent), var(--accent2)); -webkit-background-clip: text; background-clip: text; color: transparent; }
	#date { margin-top: 4px; text-transform: capitalize; }
	#zone { color: var(--dim); font-size: 12px; margin-top: 4px; }
	label { display: block; font-size: 13px; color: var(--dim); margin: 12px 0 6px; }
	label:first-of-type { margin-top: 0; }
	input, textarea { width: 100%; background: var(--inset); color: var(--text); border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; font: inherit; }
	textarea { min-height: 90px; resize: vertical; }
	input:focus, textarea:focus { outline: 2px solid var(--accent); outline-offset: -1px; }
	.row { display: flex; gap: 10px; }
	.row > div { flex: 1; min-width: 0; }
	input[type=color] { height: 42px; padding: 3px; cursor: pointer; }
	.actions { display: flex; gap: 10px; margin-top: 16px; }
	button { font: inherit; font-weight: 600; border: 0; border-radius: 8px; padding: 10px 18px; cursor: pointer; }
	.send { flex: 1; background: linear-gradient(90deg, var(--accent), var(--accent2)); color: #071012; }
	.clear { background: var(--inset); color: #e6505a; border: 1px solid var(--line); }
	button:disabled { opacity: .55; cursor: default; }
	.status { font-size: 14px; margin-top: 12px; min-height: 20px; }
	.status.ok { color: #40dc78; } .status.err { color: #e6505a; }
	.live { color: var(--dim); font-size: 14px; word-wrap: break-word; white-space: pre-wrap; }
	.live b { color: var(--text); }
</style>
</head>
<body>
<header style="display:flex;align-items:center;gap:12px"><h1 style="flex:1">Visual</h1><a href="/conectados" style="color:#8fa8a6;text-decoration:none;font-size:14px">Conectados →</a></header>
<main>
	<div class="card clock">
		<h2>Hora</h2>
		<div id="time">--:--:--</div>
		<div id="date"></div>
		<div id="zone"></div>
	</div>

	<div class="card">
		<h2>Enviar al hub</h2>
		<label for="key">Clave</label>
		<input id="key" type="password" autocomplete="current-password" placeholder="VISUAL_KEY">
		<label for="title">Título</label>
		<input id="title" type="text" maxlength="80">
		<label for="text">Mensaje</label>
		<textarea id="text" maxlength="400"></textarea>
		<div class="row">
			<div><label for="color">Color</label><input id="color" type="color" value="#40e0d0"></div>
			<div><label for="duration">Segundos en pantalla</label><input id="duration" type="number" min="1" max="60" value="8"></div>
		</div>
		<div class="actions">
			<button class="send" id="send">Enviar a todos</button>
			<button class="clear" id="clear">Quitar</button>
		</div>
		<div class="status" id="status"></div>
	</div>

	<div class="card">
		<h2>Ahora mismo en el feed</h2>
		<div class="live" id="live">Cargando…</div>
	</div>
</main>
<script>
(function () {
	var $ = function (id) { return document.getElementById(id); };
	var time = $('time'), date = $('date'), zone = $('zone');
	zone.textContent = Intl.DateTimeFormat().resolvedOptions().timeZone;
	function tick() {
		var now = new Date();
		time.textContent = now.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
		date.textContent = now.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
	}
	tick();
	setInterval(tick, 1000);

	var key = $('key'), status = $('status'), live = $('live');
	try { key.value = localStorage.getItem('stux_visual_key') || ''; } catch (e) {}

	function say(cls, msg) { status.className = 'status ' + cls; status.textContent = msg; }

	async function post(body) {
		body.key = key.value;
		var res = await fetch('/api/visual/send', {
			body: JSON.stringify(body),
			headers: { 'Content-Type': 'application/json' },
			method: 'POST',
		});
		var out = await res.json().catch(function () { return {}; });
		if (!res.ok) throw new Error(out.error || ('Error ' + res.status));
		try { localStorage.setItem('stux_visual_key', key.value); } catch (e) {}
		return out;
	}

	$('send').onclick = async function () {
		var btn = $('send'); btn.disabled = true;
		try {
			await post({ title: $('title').value, text: $('text').value, color: $('color').value, duration: Number($('duration').value) });
			say('ok', '✅ Enviado. Lo ven todos los que tienen el hub ejecutado.');
			refresh();
		} catch (err) { say('err', '❌ ' + err.message); }
		btn.disabled = false;
	};
	$('clear').onclick = async function () {
		try { await post({ clear: true }); say('ok', '✅ Quitado.'); refresh(); }
		catch (err) { say('err', '❌ ' + err.message); }
	};

	async function refresh() {
		try {
			var data = await (await fetch('/api/visual/feed', { cache: 'no-store' })).json();
			if (!data.visual) { live.textContent = 'Nada en pantalla.'; return; }
			live.textContent = '';
			var b = document.createElement('b');
			b.textContent = data.visual.title || '(sin título)';
			live.appendChild(b);
			live.appendChild(document.createTextNode('\\n' + data.visual.text + '\\n(' + data.visual.remaining + ' s restantes)'));
		} catch (e) { live.textContent = 'Sin conexión.'; }
	}
	refresh();
	setInterval(refresh, 2000);
})();
</script>
</body>
</html>`;

module.exports.get = () => ({
	handler: async (req, res) => {
		res.type('text/html; charset=utf-8').send(PAGE);
	},
});
