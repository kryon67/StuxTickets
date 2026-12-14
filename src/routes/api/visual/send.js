// Stux: envio desde el panel /visual. Protegido con la variable VISUAL_KEY.
const visual = require('../../../lib/visual');

module.exports.post = () => ({
	handler: async (req, res) => {
		res.header('Cache-Control', 'no-store');
		if (!process.env.VISUAL_KEY) {
			return res.code(503).send({ error: 'Falta la variable VISUAL_KEY en Railway.' });
		}
		if (visual.tooManyFailures(req.ip)) {
			return res.code(429).send({ error: 'Demasiados intentos. Espera un minuto.' });
		}
		const body = req.body && typeof req.body === 'object' ? req.body : {};
		if (!visual.keyOk(body.key)) {
			visual.recordFailure(req.ip);
			return res.code(401).send({ error: 'Clave incorrecta.' });
		}
		const result = body.clear === true ? visual.clear() : visual.send(body);
		if (result.error) return res.code(400).send(result);
		res.code(200).send(result);
	},
});
