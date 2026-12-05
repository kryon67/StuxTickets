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
			description: 'Pone un panel de tickets nuevo (para cambiar uno ya puesto usa /editarpanel)',
			dmPermission: false,
			name: 'panel',
			options: [
				{
					channelTypes: [ChannelType.GuildText],
					description: 'Canal donde se pone (por defecto: este canal)',
					name: 'canal',
					type: ApplicationCommandOptionType.Channel,
				},
				{
					description: 'Nombre de la categoría de tickets (por defecto: la última creada)',
					name: 'categoria',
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
				content: '❌ Solo los administradores pueden usar /panel.',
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
				return interaction.editReply({ content: '❌ No hay categorías. Usa **/setup** primero.' });
			}

			// Pick the category by name, or the most recent one
			const wanted = interaction.options.getString('categoria', false);
			const category = wanted
				? settings.categories.find(c => c.name.toLowerCase() === wanted.toLowerCase())
				: settings.categories[0];
			if (!category) {
				const names = settings.categories.map(c => `\`${c.name}\``).join(', ');
				return interaction.editReply({ content: `❌ No encontré esa categoría. Tienes: ${names}` });
			}

			const target = interaction.options.getChannel('canal', false) || interaction.channel;
			const channel = await client.channels.fetch(target.id);

			await channel.send(buildPanel({
				...look,
				categoryId: category.id,
				colour: look.colour || settings.primaryColour,
				footer: settings.footer,
			}));

			return interaction.editReply({ content: `✅ Panel puesto en ${channel}. Para cambiarlo después usa **/editarpanel**.` });
		} catch (error) {
			client.log.error(error);
			return interaction.editReply({ content: `❌ Error en /panel: ${error.message}` });
		}
	}
};
