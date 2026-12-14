// Stux: pagina para ver quien tiene el hub ejecutado ahora mismo.
const PAGE = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Conectados · Stux Tickets</title>
<style>
	:root { --bg:#0b1114; --panel:#121c21; --inset:#18262c; --line:#24363d; --text:#e3f2f0; --dim:#8fa8a6; --accent:#40E0D0; --accent2:#8c64dc; }
	* { box-sizing: border-box; }
	body { margin: 0; min-height: 100vh; background: var(--bg); color: var(--text); font: 15px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
	header { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-bottom: 1px solid var(--line); background: var(--panel); }
	header h1 { font-size: 17px; margin: 0; flex: 1; background: linear-gradient(90deg, var(--accent), var(--accent2)); -webkit-background-clip: text; background-clip: text; color: transparent; }
	header a { color: var(--dim); text-decoration: none; font-size: 14px; }
	main { max-width: 560px; margin: 0 auto; padding: 18px; }
	.card { background: var(--panel); border: 1px solid var(--line); border-radius: 14px; padding: 18px; margin-bottom: 16px; }
	.card h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: var(--dim); margin: 0 0 12px; }
	label { display: block; font-size: 13px; color: var(--dim); margin-bottom: 6px; }
	input { width: 100%; background: var(--inset); color: var(--text); border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; font: inherit; }
	input:focus { outline: 2px solid var(--accent); outline-offset: -1px; }
	.count { font-size: 48px; font-weight: 700; text-align: center; background: linear-gradient(90deg, var(--accent), var(--accent2)); -webkit-background-clip: text; background-clip: text; color: transparent; }
	.sub { text-align: center; color: var(--dim); font-size: 13px; }
	.user { display: flex; justify-content: space-between; gap: 10px; padding: 10px 0; border-top: 1px solid var(--line); }
	.user:first-child { border-top: 0; }
	.user .name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
	.user .meta { color: var(--dim); font-size: 12px; text-align: right; white-space: nowrap; }
	.empty { color: var(--dim); text-align: center; padding: 10px 0; }
	.status { font-size: 14px; margin-top: 10px; min-height: 20px; color: #e6505a; }
</style>
</head>
<body>
<header><a href="/visual">← Visual</a><h1>Conectados</h1></header>
<main>
	<div class="card">
		<label for="key">Clave</label>
		<input id="key" type="password" autocomplete="current-password" placeholder="VISUAL_KEY">
		<div class="status" id="status"></div>
	</div>
	<div class="card">
		<div class="count" id="count">–</div>
		<div class="sub">con el hub ejecutado ahora mismo</div>
	</div>
	<div class="card">
		<h2>Lista</h2>
		<div id="list"><div class="empty">Escribe la clave para ver la lista.</div></div>
	</div>
</main>
<script>
(function () {
	var key = document.getElementById('key');
	var status = document.getElementById('status');
	var list = document.getElementById('list');
	var countEl = document.getElementById('count');
	try { key.value = localStorage.getItem('stux_visual_key') || ''; } catch (e) {}

	function ago(ms) {
		var s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
		if (s < 60) return s + ' s';
		var m = Math.floor(s / 60);
		return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
	}

	async function refresh() {
		if (!key.value) return;
		try {
			var res = await fetch('/api/visual/online', {
				body: JSON.stringify({ key: key.value }),
				headers: { 'Content-Type': 'application/json' },
				method: 'POST',
			});
			var out = await res.json().catch(function () { return {}; });
			if (!res.ok) { status.textContent = '❌ ' + (out.error || ('Error ' + res.status)); return; }
			status.textContent = '';
			try { localStorage.setItem('stux_visual_key', key.value); } catch (e) {}
			countEl.textContent = out.count;
			list.textContent = '';
			if (!out.users.length) {
				var empty = document.createElement('div'); empty.className = 'empty'; empty.textContent = 'Nadie conectado.'; list.appendChild(empty);
				return;
			}
			out.users.forEach(function (u) {
				var row = document.createElement('div'); row.className = 'user';
				var name = document.createElement('div'); name.className = 'name'; name.textContent = u.name;
				var meta = document.createElement('div'); meta.className = 'meta';
				meta.textContent = 'ID ' + u.id + ' · hace ' + ago(u.since);
				row.appendChild(name); row.appendChild(meta); list.appendChild(row);
			});
		} catch (e) { status.textContent = '❌ Sin conexión.'; }
	}
	key.addEventListener('change', refresh);
	refresh();
	setInterval(refresh, 3000);
})();
</script>
</body>
</html>`;

module.exports.get = () => ({
	handler: async (req, res) => {
		res.type('text/html; charset=utf-8').send(PAGE);
	},
});
