// Stux Tickets: one-command setup (ticket category + panel with Stux branding)
const { SlashCommand } = require('@eartharoid/dbf');
const {
	ApplicationCommandOptionType,
	ChannelType,
	MessageFlags,
	PermissionFlagsBits,
} = require('discord.js');
const { updateStaffRoles } = require('../../lib/users');
const {
	buildPanel, LOOK_OPTIONS, readLook,
} = require('../../lib/stux-panel');


module.exports = class SetupSlashCommand extends SlashCommand {
	constructor(client, options) {
		super(client, {
			...options,
			defaultMemberPermissions: PermissionFlagsBits.Administrator,
			description: 'Create the ticket category and the Stux panel',
			dmPermission: false,
			name: 'setup',
			options: [
				{
					description: 'Role that can see and answer tickets',
					name: 'staff',
					required: true,
					type: ApplicationCommandOptionType.Role,
				},
				{
					description: 'Channel for the panel (a new one is created if empty)',
					name: 'channel',
					required: false,
					type: ApplicationCommandOptionType.Channel,
					channelTypes: [ChannelType.GuildText],
				},
				{
					description: 'Category name (default: Support)',
					name: 'name',
					required: false,
					type: ApplicationCommandOptionType.String,
				},
				...LOOK_OPTIONS.map(o => ({ ...o })),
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
				content: '❌ Only administrators can use /setup.',
				flags: MessageFlags.Ephemeral,
			});
		}

		await interaction.deferReply({ flags: MessageFlags.Ephemeral });

		const guild = interaction.guild;
		const staffRole = interaction.options.getRole('staff', true);
		const panelChannelOpt = interaction.options.getChannel('channel', false);
		const name = interaction.options.getString('name', false) || 'Support';

		try {
			const look = readLook(interaction);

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
					description: 'Open a ticket to get help from the staff',
					discordCategory: discordCategory.id,
					emoji: '🎫',
					guild: { connect: { id: guild.id } },
					name,
					openingMessage: 'Thanks for contacting **Stux Hub**! Explain your problem and a staff member will help you soon.',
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
					name: 'create-ticket',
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

			await panelChannel.send(buildPanel({
				...look,
				categoryId: category.id,
				colour: look.colour || settings.primaryColour,
				footer: settings.footer,
			}));

			return interaction.editReply({
				content: `✅ Done. Panel in ${panelChannel}, tickets are created in **${discordCategory.name}** and only ${staffRole} can see them.`,
			});
		} catch (error) {
			client.log.error(error);
			return interaction.editReply({ content: `❌ Error in /setup: ${error.message}` });
		}
	}
};
