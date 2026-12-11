// Stux Tickets: /logs <channel> sets where ticket logs (open, claim, unclaim, close) are sent
const { SlashCommand } = require('@eartharoid/dbf');
const {
	ApplicationCommandOptionType,
	ChannelType,
	EmbedBuilder,
	MessageFlags,
	PermissionFlagsBits,
} = require('discord.js');

module.exports = class LogsSlashCommand extends SlashCommand {
	constructor(client, options) {
		super(client, {
			...options,
			defaultMemberPermissions: PermissionFlagsBits.ManageGuild,
			description: 'Set the channel where ticket logs are sent',
			dmPermission: false,
			name: 'logs',
			options: [
				{
					channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
					description: 'The channel for ticket logs',
					name: 'channel',
					required: true,
					type: ApplicationCommandOptionType.Channel,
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

		const channel = interaction.options.getChannel('channel', true);
		const me = interaction.guild.members.me;
		const permissions = me.permissionsIn(channel);

		if (!permissions.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
			return await interaction.reply({
				embeds: [
					new EmbedBuilder()
						.setColor('#FF5A6E')
						.setTitle('❌ Missing permissions')
						.setDescription(`I need **View Channel**, **Send Messages** and **Embed Links** in ${channel}.`),
				],
				flags: MessageFlags.Ephemeral,
			});
		}

		await client.prisma.guild.upsert({
			create: {
				id: interaction.guild.id,
				logChannel: channel.id,
			},
			update: { logChannel: channel.id },
			where: { id: interaction.guild.id },
		});

		await interaction.reply({
			embeds: [
				new EmbedBuilder()
					.setColor('#34E880')
					.setTitle('✅ Logs enabled')
					.setDescription(`Ticket logs (opened, claimed, unclaimed and closed) will be sent to ${channel}.`),
			],
			flags: MessageFlags.Ephemeral,
		});
	}
};
