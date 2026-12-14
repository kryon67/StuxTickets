// Stux: lista de conectados al hub. Protegido con VISUAL_KEY (POST para que la clave no vaya en la URL).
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
		res.code(200).send(visual.online());
	},
});
