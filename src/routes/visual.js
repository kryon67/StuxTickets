// Stux: "Visual" page that shows the current time (viewer's local time zone)
const PAGE = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Visual · Stux Tickets</title>
<style>
	:root { --bg:#0b1114; --panel:#121c21; --line:#24363d; --text:#e3f2f0; --dim:#8fa8a6; --accent:#40E0D0; --accent2:#8c64dc; }
	* { box-sizing: border-box; }
	body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; background: var(--bg); color: var(--text); font: 15px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
	header { padding: 14px 18px; border-bottom: 1px solid var(--line); background: var(--panel); }
	header h1 { font-size: 17px; margin: 0; background: linear-gradient(90deg, var(--accent), var(--accent2)); -webkit-background-clip: text; background-clip: text; color: transparent; }
	main { flex: 1; display: flex; align-items: center; justify-content: center; padding: 18px; }
	.card { width: 100%; max-width: 420px; text-align: center; background: var(--panel); border: 1px solid var(--line); border-radius: 14px; padding: 28px 18px; }
	.card h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: var(--dim); margin: 0 0 10px; }
	#time { font-size: 56px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: .02em; background: linear-gradient(90deg, var(--accent), var(--accent2)); -webkit-background-clip: text; background-clip: text; color: transparent; }
	#date { color: var(--text); margin-top: 6px; text-transform: capitalize; }
	#zone { color: var(--dim); font-size: 12px; margin-top: 4px; }
</style>
</head>
<body>
<header><h1>Visual</h1></header>
<main>
	<div class="card">
		<h2>Hora</h2>
		<div id="time">--:--:--</div>
		<div id="date"></div>
		<div id="zone"></div>
	</div>
</main>
<script>
(function () {
	var time = document.getElementById('time');
	var date = document.getElementById('date');
	var zone = document.getElementById('zone');
	var tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
	zone.textContent = tz;
	function tick() {
		var now = new Date();
		time.textContent = now.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
		date.textContent = now.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
	}
	tick();
	setInterval(tick, 1000);
})();
</script>
</body>
</html>`;

module.exports.get = () => ({
	handler: async (req, res) => {
		res.type('text/html; charset=utf-8').send(PAGE);
	},
});
