// Stux Tickets: one-command setup (ticket category + panel with Stux branding)
const { SlashCommand } = require('@eartharoid/dbf');
const {
	ActionRowBuilder,
	ApplicationCommandOptionType,
	ButtonBuilder,
	ButtonStyle,
	ChannelType,
	EmbedBuilder,
	MessageFlags,
	PermissionFlagsBits,
} = require('discord.js');
const { updateStaffRoles } = require('../../lib/users');

const ASSETS = 'https://raw.githubusercontent.com/kryon67/StuxTickets/main/assets';
const BANNER = `${ASSETS}/StuxBanner.png`;
const LOGO = `${ASSETS}/StuxLogo.png`;
const DEFAULT_TITLE = '🎫 Soporte · Stux Hub';
const DEFAULT_MESSAGE = '¿Necesitas ayuda? Toca el botón de abajo para abrir un ticket privado con el staff.';

module.exports = class SetupSlashCommand extends SlashCommand {
	constructor(client, options) {
		super(client, {
			...options,
			defaultMemberPermissions: PermissionFlagsBits.Administrator,
			description: 'Crea la categoría de tickets y el panel de Stux',
			dmPermission: false,
			name: 'setup',
			options: [
				{
					description: 'Rol que puede ver y contestar los tickets',
					name: 'staff',
					required: true,
					type: ApplicationCommandOptionType.Role,
				},
				{
					description: 'Canal donde se pone el panel (si no, se crea uno)',
					name: 'canal',
					required: false,
					type: ApplicationCommandOptionType.Channel,
					channelTypes: [ChannelType.GuildText],
				},
				{
					description: 'Nombre de la categoría (por defecto: Soporte)',
					name: 'nombre',
					required: false,
					type: ApplicationCommandOptionType.String,
				},
				{
					description: 'Título del panel',
					name: 'titulo',
					required: false,
					type: ApplicationCommandOptionType.String,
				},
				{
					description: 'Mensaje del panel (usa \\n para salto de línea)',
					name: 'mensaje',
					required: false,
					type: ApplicationCommandOptionType.String,
				},
			],
		});
	}

	/**
	 * @param {import("discord.js").ChatInputCommandInteraction} interaction
	 */
	async run(interaction) {
		/** @type {import("client")} */
		const client = this.client;

		// Only server admins may run setup
		if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
			return interaction.reply({
				content: '❌ Solo los administradores pueden usar /setup.',
				flags: MessageFlags.Ephemeral,
			});
		}

		await interaction.deferReply({ flags: MessageFlags.Ephemeral });

		const guild = interaction.guild;
		const staffRole = interaction.options.getRole('staff', true);
		const panelChannelOpt = interaction.options.getChannel('canal', false);
		const name = interaction.options.getString('nombre', false) || 'Soporte';
		const title = interaction.options.getString('titulo', false) || DEFAULT_TITLE;
		const message = (interaction.options.getString('mensaje', false) || DEFAULT_MESSAGE).replace(/\\n/g, '\n');

		try {
			// Make sure the guild row exists (defaults come from the Stux middleware)
			let settings = await client.prisma.guild.findUnique({ where: { id: guild.id } });
			if (!settings) settings = await client.prisma.guild.create({ data: { id: guild.id } });

			const allow = ['ViewChannel', 'ReadMessageHistory', 'SendMessages', 'EmbedLinks', 'AttachFiles'];

			// Discord category where ticket channels are created (hidden from everyone)
			const discordCategory = await guild.channels.create({
				name: `🎫 ${name}`,
				permissionOverwrites: [
					{ deny: ['ViewChannel'], id: guild.roles.everyone },
					{ allow, id: client.user.id },
					{ allow, id: staffRole.id },
				],
				reason: `Stux Tickets setup by ${interaction.user.tag}`,
				type: ChannelType.GuildCategory,
			});

			// Ticket category in the database
			const category = await client.prisma.category.create({
				data: {
					channelName: 'ticket-{num}',
					description: 'Abre un ticket para recibir ayuda del staff',
					discordCategory: discordCategory.id,
					emoji: '🎫',
					guild: { connect: { id: guild.id } },
					name,
					openingMessage: '¡Gracias por contactar a **Stux Hub**! Explica tu problema y un miembro del staff te atenderá pronto.',
					staffRoles: [staffRole.id],
				},
			});

			// Refresh caches like the settings portal does
			await client.tickets.getCategory(category.id, true);
			await updateStaffRoles(guild);

			// Panel channel: the one given, or a new read-only channel
			const panelChannel = panelChannelOpt
				? await client.channels.fetch(panelChannelOpt.id)
				: await guild.channels.create({
					name: 'crear-ticket',
					permissionOverwrites: [
						{
							allow: ['ViewChannel', 'ReadMessageHistory'],
							deny: ['SendMessages', 'AddReactions', 'AttachFiles'],
							id: guild.roles.everyone,
						},
						{ allow: ['ViewChannel', 'SendMessages', 'EmbedLinks'], id: client.user.id },
					],
					position: 0,
					reason: 'Stux Tickets panel',
					type: ChannelType.GuildText,
				});

			const embed = new EmbedBuilder()
				.setColor(settings.primaryColour || '#40E0D0')
				.setTitle(title)
				.setDescription(message)
				.setImage(BANNER)
				.setThumbnail(LOGO)
				.setFooter({ iconURL: LOGO, text: settings.footer || 'Stux Hub' });

			const button = new ButtonBuilder()
				.setCustomId(JSON.stringify({ action: 'create', target: category.id }))
				.setStyle(ButtonStyle.Primary)
				.setLabel('Abrir ticket')
				.setEmoji('🎫');

			await panelChannel.send({
				components: [new ActionRowBuilder().setComponents(button)],
				embeds: [embed],
			});

			return interaction.editReply({
				content: `✅ Listo. Panel en ${panelChannel}, los tickets se crean en **${discordCategory.name}** y solo los ve ${staffRole}.`,
			});
		} catch (error) {
			client.log.error(error);
			return interaction.editReply({ content: `❌ Error en /setup: ${error.message}` });
		}
	}
};
