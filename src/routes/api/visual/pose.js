// Stux: sincronizacion de posicion visual entre usuarios del hub (solo mismo servidor de Roblox).
const visual = require('../../../lib/visual');

module.exports.post = () => ({
	handler: async (req, res) => {
		res.header('Cache-Control', 'no-store');
		const result = visual.pose(req.body);
		if (result.error) return res.code(400).send(result);
		res.code(200).send(result);
	},
});
