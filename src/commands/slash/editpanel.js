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
			description: 'Edit an existing panel; anything left empty stays the same',
			dmPermission: false,
			name: 'editpanel',
			options: [
				{
					channelTypes: [ChannelType.GuildText],
					description: 'Channel where the panel is (default: this channel)',
					name: 'channel',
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
				content: '❌ Only administrators can use /editpanel.',
				flags: MessageFlags.Ephemeral,
			});
		}

		await interaction.deferReply({ flags: MessageFlags.Ephemeral });

		try {
			const look = readLook(interaction);
			const target = interaction.options.getChannel('channel', false) || interaction.channel;
			const channel = await client.channels.fetch(target.id);

			const msg = await findPanel(channel, client.user.id);
			if (!msg) {
				return interaction.editReply({ content: `❌ I could not find a panel in ${channel}. Use the **channel** option or post one with **/panel**.` });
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
				if (!category) throw new Error('I could not find the category of this panel.');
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
			if (changed) parts.push(`✅ Panel updated in ${channel}.`);
			if (ticketChanged) parts.push('✅ Ticket opening message updated (visible in new tickets).');
			return interaction.editReply({
				content: parts.length
					? parts.join('\n')
					: 'ℹ️ You did not change anything. Pick an option: for the panel (title, message, button, button_color, color, emoji) or for the ticket (ticket_title, ticket_message, ticket_color, ticket_image).',
			});
		} catch (error) {
			client.log.error(error);
			return interaction.editReply({ content: `❌ Error in /editpanel: ${error.message}` });
		}
	}
};
