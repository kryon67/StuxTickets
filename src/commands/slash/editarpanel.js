// Stux Tickets: edit the existing panel in place; anything left empty keeps its saved value
const { SlashCommand } = require('@eartharoid/dbf');
const {
	ApplicationCommandOptionType,
	ChannelType,
	MessageFlags,
	PermissionFlagsBits,
} = require('discord.js');
const {
	buildOpening, buildPanel, findPanel, LOOK_OPTIONS, parseOpening, readLook, readPanel, readTicketLook, TICKET_OPTIONS,
} = require('../../lib/stux-panel');

module.exports = class EditPanelSlashCommand extends SlashCommand {
	constructor(client, options) {
		super(client, {
			...options,
			defaultMemberPermissions: PermissionFlagsBits.Administrator,
			description: 'Cambia el panel ya puesto; lo que dejes vacío se queda igual',
			dmPermission: false,
			name: 'editarpanel',
			options: [
				{
					channelTypes: [ChannelType.GuildText],
					description: 'Canal donde está el panel (por defecto: este canal)',
					name: 'canal',
					type: ApplicationCommandOptionType.Channel,
				},
				...LOOK_OPTIONS.map(o => ({ ...o })),
				...TICKET_OPTIONS.map(o => ({ ...o })),
			],
		});
	}

	/**
	 * @param {import("discord.js").ChatInputCommandInteraction} interaction
	 */
	async run(interaction) {
		/** @type {import("client")} */
		const client = this.client;

		// Only server admins may edit panels
		if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
			return interaction.reply({
				content: '❌ Solo los administradores pueden usar /editarpanel.',
				flags: MessageFlags.Ephemeral,
			});
		}

		await interaction.deferReply({ flags: MessageFlags.Ephemeral });

		try {
			const look = readLook(interaction);
			const target = interaction.options.getChannel('canal', false) || interaction.channel;
			const channel = await client.channels.fetch(target.id);

			const msg = await findPanel(channel, client.user.id);
			if (!msg) {
				return interaction.editReply({ content: `❌ No encontré un panel en ${channel}. Usa la opción **canal** o pon uno con **/panel**.` });
			}

			// Start from what the panel already has, then apply only the fields given
			const saved = readPanel(msg);
			const next = { ...saved };
			for (const [k, v] of Object.entries(look)) if (v !== undefined) next[k] = v;

			// The category stays the same, so tickets keep going to the same place
			const changed = Object.entries(look).filter(([, v]) => v !== undefined).length;
			if (changed) await msg.edit(buildPanel(next));

			// What shows inside a ticket when it opens (saved on the category)
			const ticketLook = readTicketLook(interaction);
			const ticketChanged = Object.entries(ticketLook).filter(([, v]) => v !== undefined).length;
			if (ticketChanged) {
				const categoryId = Number(saved.categoryId);
				const category = await client.prisma.category.findUnique({ where: { id: categoryId } });
				if (!category) throw new Error('No encontré la categoría de este panel.');
				const current = parseOpening(category.openingMessage);
				const opening = {
					colour: ticketLook.colour ?? current.colour,
					text: ticketLook.text ?? current.text,
					title: ticketLook.title ?? current.title,
				};
				const data = { openingMessage: buildOpening(opening) };
				if (ticketLook.image !== undefined) data.image = ticketLook.image;
				await client.prisma.category.update({ data, where: { id: categoryId } });
				await client.tickets.getCategory(categoryId, true);
			}

			const parts = [];
			if (changed) parts.push(`✅ Panel actualizado en ${channel}.`);
			if (ticketChanged) parts.push('✅ Mensaje al abrir ticket actualizado (se ve en los tickets nuevos).');
			return interaction.editReply({
				content: parts.length
					? parts.join('\n')
					: 'ℹ️ No cambiaste nada. Elige alguna opción: del panel (titulo, mensaje, boton, color_boton, color, emoji) o del ticket (ticket_titulo, ticket_mensaje, ticket_color, ticket_imagen).',
			});
		} catch (error) {
			client.log.error(error);
			return interaction.editReply({ content: `❌ Error en /editarpanel: ${error.message}` });
		}
	}
};
