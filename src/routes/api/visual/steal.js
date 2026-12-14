// Stux: guarda un evento steal (~30 s, agrupado por jobId). Los demas del mismo servidor lo reciben via /api/visual/pose.
const visual = require('../../../lib/visual');

module.exports.post = () => ({
	handler: async (req, res) => {
		res.header('Cache-Control', 'no-store');
		const result = visual.steal(req.body);
		if (result.error === 'rate') return res.code(429).send({ ok: false });
		if (result.error) return res.code(400).send({ ok: false });
		res.code(200).send({ ok: true });
	},
});
