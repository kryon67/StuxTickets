// Stux Tickets: post a new ticket panel for an existing category with custom text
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

const ASSETS = 'https://raw.githubusercontent.com/kryon67/StuxTickets/main/assets';
const BANNER = `${ASSETS}/StuxBanner.png`;
const LOGO = `${ASSETS}/StuxLogo.png`;

module.exports = class PanelSlashCommand extends SlashCommand {
	constructor(client, options) {
		super(client, {
			...options,
			defaultMemberPermissions: PermissionFlagsBits.Administrator,
			description: 'Pone un panel de tickets con tu propio título y mensaje',
			dmPermission: false,
			name: 'panel',
			options: [
				{
					description: 'Título del panel',
					name: 'titulo',
					required: true,
					type: ApplicationCommandOptionType.String,
				},
				{
					description: 'Mensaje del panel (usa \\n para salto de línea)',
					name: 'mensaje',
					required: true,
					type: ApplicationCommandOptionType.String,
				},
				{
					description: 'Canal donde se pone (por defecto: este canal)',
					name: 'canal',
					required: false,
					type: ApplicationCommandOptionType.Channel,
					channelTypes: [ChannelType.GuildText],
				},
				{
					description: 'Nombre de la categoría de tickets (por defecto: la última creada)',
					name: 'categoria',
					required: false,
					type: ApplicationCommandOptionType.String,
				},
				{
					description: 'Texto del botón (por defecto: Abrir ticket)',
					name: 'boton',
					required: false,
					type: ApplicationCommandOptionType.String,
				},
				{
					choices: [
						{ name: 'Azul', value: 'Primary' },
						{ name: 'Gris', value: 'Secondary' },
						{ name: 'Verde', value: 'Success' },
						{ name: 'Rojo', value: 'Danger' },
					],
					description: 'Color del botón (por defecto: Azul)',
					name: 'color_boton',
					required: false,
					type: ApplicationCommandOptionType.String,
				},
				{
					description: 'Emoji del botón (por defecto: 🎫)',
					name: 'emoji',
					required: false,
					type: ApplicationCommandOptionType.String,
				},
				{
					description: 'Color de la barra del panel en hex, ej. #40E0D0',
					name: 'color',
					required: false,
					type: ApplicationCommandOptionType.String,
				},
				{
					description: 'Mostrar el banner de Stux (por defecto: sí)',
					name: 'banner',
					required: false,
					type: ApplicationCommandOptionType.Boolean,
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

		// Only server admins may post panels
		if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
			return interaction.reply({
				content: '❌ Solo los administradores pueden usar /panel.',
				flags: MessageFlags.Ephemeral,
			});
		}

		await interaction.deferReply({ flags: MessageFlags.Ephemeral });

		try {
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

			const title = interaction.options.getString('titulo', true);
			const message = interaction.options.getString('mensaje', true).replace(/\\n/g, '\n');
			const label = interaction.options.getString('boton', false) || 'Abrir ticket';
			const target = interaction.options.getChannel('canal', false) || interaction.channel;
			const buttonStyle = ButtonStyle[interaction.options.getString('color_boton', false) || 'Primary'];
			const buttonEmoji = interaction.options.getString('emoji', false) || '🎫';
			const showBanner = interaction.options.getBoolean('banner', false) ?? true;

			// Validate the optional hex colour
			let colour = interaction.options.getString('color', false);
			if (colour) {
				colour = colour.trim();
				if (!colour.startsWith('#')) colour = `#${colour}`;
				if (!/^#[0-9a-fA-F]{6}$/.test(colour)) {
					return interaction.editReply({ content: '❌ Color inválido. Usa formato hex, ej. `#40E0D0`.' });
				}
			}
			const channel = await client.channels.fetch(target.id);

			const embed = new EmbedBuilder()
				.setColor(colour || settings.primaryColour || '#40E0D0')
				.setTitle(title)
				.setDescription(message)
				.setThumbnail(LOGO)
				.setFooter({ iconURL: LOGO, text: settings.footer || 'Stux Hub' });

			if (showBanner) embed.setImage(BANNER);

			const button = new ButtonBuilder()
				.setCustomId(JSON.stringify({ action: 'create', target: category.id }))
				.setStyle(buttonStyle)
				.setLabel(label.slice(0, 80))
				.setEmoji(buttonEmoji);

			await channel.send({
				components: [new ActionRowBuilder().setComponents(button)],
				embeds: [embed],
			});

			return interaction.editReply({ content: `✅ Panel puesto en ${channel}. Ya puedes borrar el panel viejo.` });
		} catch (error) {
			client.log.error(error);
			return interaction.editReply({ content: `❌ Error en /panel: ${error.message}` });
		}
	}
};
