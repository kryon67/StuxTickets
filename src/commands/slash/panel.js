// Stux Tickets: post a new ticket panel for an existing category
const { SlashCommand } = require('@eartharoid/dbf');
const {
	ApplicationCommandOptionType,
	ChannelType,
	MessageFlags,
	PermissionFlagsBits,
} = require('discord.js');
const {
	buildPanel, LOOK_OPTIONS, readLook,
} = require('../../lib/stux-panel');

module.exports = class PanelSlashCommand extends SlashCommand {
	constructor(client, options) {
		super(client, {
			...options,
			defaultMemberPermissions: PermissionFlagsBits.Administrator,
			description: 'Post a new ticket panel (use /editpanel to change an existing one)',
			dmPermission: false,
			name: 'panel',
			options: [
				{
					channelTypes: [ChannelType.GuildText],
					description: 'Channel to post it in (default: this channel)',
					name: 'channel',
					type: ApplicationCommandOptionType.Channel,
				},
				{
					description: 'Ticket category name (default: the latest created)',
					name: 'category',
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

		// Only server admins may post panels
		if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
			return interaction.reply({
				content: '❌ Only administrators can use /panel.',
				flags: MessageFlags.Ephemeral,
			});
		}

		await interaction.deferReply({ flags: MessageFlags.Ephemeral });

		try {
			const look = readLook(interaction);
			const guild = interaction.guild;
			const settings = await client.prisma.guild.findUnique({
				include: { categories: { orderBy: { id: 'desc' } } },
				where: { id: guild.id },
			});

			if (!settings?.categories?.length) {
				return interaction.editReply({ content: '❌ There are no categories. Use **/setup** first.' });
			}

			// Pick the category by name, or the most recent one
			const wanted = interaction.options.getString('category', false);
			const category = wanted
				? settings.categories.find(c => c.name.toLowerCase() === wanted.toLowerCase())
				: settings.categories[0];
			if (!category) {
				const names = settings.categories.map(c => `\`${c.name}\``).join(', ');
				return interaction.editReply({ content: `❌ I could not find that category. You have: ${names}` });
			}

			const target = interaction.options.getChannel('channel', false) || interaction.channel;
			const channel = await client.channels.fetch(target.id);

			await channel.send(buildPanel({
				...look,
				categoryId: category.id,
				colour: look.colour || settings.primaryColour,
				footer: settings.footer,
			}));

			return interaction.editReply({ content: `✅ Panel posted in ${channel}. To change it later use **/editpanel**.` });
		} catch (error) {
			client.log.error(error);
			return interaction.editReply({ content: `❌ Error in /panel: ${error.message}` });
		}
	}
};
