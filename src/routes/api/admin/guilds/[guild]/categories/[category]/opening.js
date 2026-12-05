// Stux: read / change what shows inside a ticket when it opens (title, text, colour, image)
const { buildOpening, parseOpening } = require('../../../../../../../lib/stux-panel');
const { logAdminEvent } = require('../../../../../../../lib/logging');

async function load(client, req) {
	const categoryId = Number(req.params.category);
	const category = categoryId && await client.prisma.category.findUnique({
		include: { guild: true },
		where: { id: categoryId },
	});
	if (!category || category.guildId !== req.params.guild) return null;
	return category;
}

module.exports.get = fastify => ({
	handler: async (req, res) => {
		/** @type {import('client')} */
		const client = req.routeOptions.config.client;
		const category = await load(client, req);
		if (!category) return res.status(404).send({ message: 'Category not found', statusCode: 404 });
		const opening = parseOpening(category.openingMessage);
		const guild = client.guilds.cache.get(req.params.guild);
		const categories = await client.prisma.category.findMany({
			select: { emoji: true, id: true, name: true },
			where: { guildId: req.params.guild },
		});
		return {
			bot: { avatar: client.user.displayAvatarURL({ size: 128 }), name: client.user.username },
			categories,
			category: { emoji: category.emoji, id: category.id, name: category.name },
			colour: opening.colour ?? null,
			footer: category.guild.footer,
			guild: { icon: guild?.iconURL({ size: 64 }) ?? null, name: guild?.name ?? '' },
			guildColour: category.guild.primaryColour,
			image: category.image ?? null,
			text: opening.text,
			title: opening.title ?? null,
		};
	},
	onRequest: [fastify.authenticate, fastify.isAdmin],
});

module.exports.patch = fastify => ({
	handler: async (req, res) => {
		/** @type {import('client')} */
		const client = req.routeOptions.config.client;
		const category = await load(client, req);
		if (!category) return res.status(404).send({ message: 'Category not found', statusCode: 404 });
		const body = req.body ?? {};

		const title = typeof body.title === 'string' ? body.title.slice(0, 200) : null;
		const text = typeof body.text === 'string' ? body.text.slice(0, 3900) : '';
		let colour = typeof body.colour === 'string' && body.colour ? body.colour.trim().toUpperCase() : null;
		if (colour && !colour.startsWith('#')) colour = '#' + colour;
		if (colour && !/^#[0-9A-F]{6}$/.test(colour)) return res.status(400).send({ message: 'Color inválido (usa #RRGGBB)', statusCode: 400 });
		const image = typeof body.image === 'string' && body.image ? body.image : null;
		if (image && !/^https?:\/\/\S+$/i.test(image)) return res.status(400).send({ message: 'La imagen debe ser un link https://', statusCode: 400 });
		if (!text) return res.status(400).send({ message: 'El mensaje no puede estar vacío', statusCode: 400 });

		await client.prisma.category.update({
			data: {
				image,
				openingMessage: buildOpening({ colour, text, title }),
			},
			where: { id: category.id },
		});
		await client.tickets.getCategory(category.id, true);

		logAdminEvent(client, {
			action: 'update',
			guildId: req.params.guild,
			target: { id: category.id, name: category.name, type: 'category' },
			userId: req.user.id,
		});
		return { ok: true };
	},
	onRequest: [fastify.authenticate, fastify.isAdmin],
});
