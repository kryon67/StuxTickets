// Stux: feed publico de solo lectura. El hub de Roblox lo consulta cada pocos segundos.
const { snapshot, touch } = require('../../../lib/visual');

module.exports.get = () => ({
	handler: async (req, res) => {
		touch(req.query);
		res
			.header('Cache-Control', 'no-store')
			.code(200)
			.send(snapshot());
	},
});
