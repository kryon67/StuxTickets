// Stux: read / change the user blacklist (users that cannot open tickets)
const blacklist = require('../../../../../lib/blacklist');
const { logAdminEvent } = require('../../../../../lib/logging');

async function describe(client, guildId) {
	const ids = await blacklist.list(client, guildId);
	const guild = client.guilds.cache.get(guildId);
	const users = [];
	for (const id of ids) {
		const user = await client.users.fetch(id).catch(() => null);
		users.push({
			avatar: user?.displayAvatarURL({ size: 64 }) ?? null,
			id,
			name: user ? (user.globalName || user.username) : 'Usuario desconocido',
			tag: user?.username ?? null,
		});
	}
	return {
		guild: { icon: guild?.iconURL({ size: 64 }) ?? null, name: guild?.name ?? '' },
		users,
	};
}

const userId = v => (typeof v === 'string' && /^\d{17,20}$/.test(v.trim()) ? v.trim() : null);

module.exports.get = fastify => ({
	handler: async req => describe(req.routeOptions.config.client, req.params.guild),
	onRequest: [fastify.authenticate, fastify.isAdmin],
});

module.exports.post = fastify => ({
	handler: async (req, res) => {
		const client = req.routeOptions.config.client;
		const id = userId(req.body?.user);
		if (!id) return res.status(400).send({ message: 'ID de usuario inválida', statusCode: 400 });
		await blacklist.add(client, req.params.guild, id);
		logAdminEvent(client, {
			action: 'update',
			guildId: req.params.guild,
			target: { id, name: 'blacklist', type: 'user' },
			userId: req.user.id,
		}).catch(() => null);
		return describe(client, req.params.guild);
	},
	onRequest: [fastify.authenticate, fastify.isAdmin],
});

module.exports.delete = fastify => ({
	handler: async (req, res) => {
		const client = req.routeOptions.config.client;
		const id = userId(req.body?.user);
		if (!id) return res.status(400).send({ message: 'ID de usuario inválida', statusCode: 400 });
		await blacklist.remove(client, req.params.guild, id);
		logAdminEvent(client, {
			action: 'update',
			guildId: req.params.guild,
			target: { id, name: 'blacklist', type: 'user' },
			userId: req.user.id,
		}).catch(() => null);
		return describe(client, req.params.guild);
	},
	onRequest: [fastify.authenticate, fastify.isAdmin],
});
