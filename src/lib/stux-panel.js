// Stux Tickets: shared helpers to build and find ticket panels
const {
	ActionRowBuilder,
	ApplicationCommandOptionType,
	ButtonBuilder,
	ButtonStyle,
	EmbedBuilder,
} = require('discord.js');

const ASSETS = 'https://raw.githubusercontent.com/kryon67/StuxTickets/main/assets';
const BANNER = `${ASSETS}/StuxBanner.png`;
const LOGO = `${ASSETS}/StuxLogo.png`;
const DEFAULT_TITLE = '🎫 Soporte · Stux Hub';
const DEFAULT_MESSAGE = '¿Necesitas ayuda? Toca el botón de abajo para abrir un ticket privado con el staff.';
const DEFAULT_LABEL = 'Abrir ticket';
const DEFAULT_EMOJI = '🎫';

// The ticket opening message keeps its title and colour in a hidden first line:
// [[stux {"title":"...","colour":"#..."}]]
const DEFAULT_TICKET_TITLE = '🎫 Ticket #{num}';
const OPENING_TAG = /^\[\[stux (\{.*?\})\]\]\n?/;

function parseOpening(raw = '') {
	const m = raw.match(OPENING_TAG);
	let meta = {};
	if (m) {
		try {
			meta = JSON.parse(m[1]);
		} catch {
			meta = {};
		}
	}
	return { colour: meta.colour, text: m ? raw.slice(m[0].length) : raw, title: meta.title };
}

function buildOpening({ colour, text, title }) {
	const meta = {};
	if (title) meta.title = title;
	if (colour) meta.colour = colour;
	return (Object.keys(meta).length ? `[[stux ${JSON.stringify(meta)}]]\n` : '') + (text ?? '');
}

// Options to change what shows inside a ticket when it opens
const TICKET_OPTIONS = [
	{
		description: 'Título del mensaje al abrir ticket ({num} = número, {user} = usuario)',
		name: 'ticket_titulo',
		type: ApplicationCommandOptionType.String,
	},
	{
		description: 'Mensaje al abrir ticket (usa \\n para salto de línea, {user} menciona)',
		name: 'ticket_mensaje',
		type: ApplicationCommandOptionType.String,
	},
	{
		description: 'Color del mensaje al abrir ticket en hex, ej. #40E0D0',
		name: 'ticket_color',
		type: ApplicationCommandOptionType.String,
	},
	{
		description: 'Link de imagen para el mensaje al abrir ticket ("quitar" para borrarla)',
		name: 'ticket_imagen',
		type: ApplicationCommandOptionType.String,
	},
];

function hexColour(value) {
	let c = value.trim();
	if (!c.startsWith('#')) c = '#' + c;
	if (!/^#[0-9a-fA-F]{6}$/.test(c)) throw new Error('El color debe ser hex de 6 dígitos, por ejemplo #40E0D0');
	return c.toUpperCase();
}

// Read the ticket options; missing ones are undefined
function readTicketLook(interaction) {
	const o = interaction.options;
	const look = {
		colour: o.getString('ticket_color', false) ?? undefined,
		image: o.getString('ticket_imagen', false) ?? undefined,
		text: o.getString('ticket_mensaje', false) ?? undefined,
		title: o.getString('ticket_titulo', false) ?? undefined,
	};
	if (look.colour) look.colour = hexColour(look.colour);
	if (look.text) look.text = look.text.replace(/\\n/g, '\n').slice(0, 3900);
	if (look.title) look.title = look.title.slice(0, 200);
	if (look.image !== undefined) {
		if (/^(quitar|none|no|reset)$/i.test(look.image.trim())) look.image = null;
		else if (!/^https?:\/\/\S+$/i.test(look.image.trim())) throw new Error('La imagen debe ser un link que empiece con https://');
		else look.image = look.image.trim();
	}
	return look;
}

// Discord only allows these four colours for normal buttons
const BUTTON_STYLES = {
	azul: ButtonStyle.Primary,
	gris: ButtonStyle.Secondary,
	rojo: ButtonStyle.Danger,
	verde: ButtonStyle.Success,
};

// Shared slash command options for the panel look
const LOOK_OPTIONS = [
	{
		description: 'Título del panel',
		name: 'titulo',
		type: ApplicationCommandOptionType.String,
	},
	{
		description: 'Mensaje del panel (usa \\n para salto de línea)',
		name: 'mensaje',
		type: ApplicationCommandOptionType.String,
	},
	{
		description: 'Texto del botón',
		name: 'boton',
		type: ApplicationCommandOptionType.String,
	},
	{
		choices: [
			{ name: 'Azul', value: 'azul' },
			{ name: 'Gris', value: 'gris' },
			{ name: 'Verde', value: 'verde' },
			{ name: 'Rojo', value: 'rojo' },
		],
		description: 'Color del botón',
		name: 'color_boton',
		type: ApplicationCommandOptionType.String,
	},
	{
		description: 'Color de la barra del panel en hex, ej. #40E0D0',
		name: 'color',
		type: ApplicationCommandOptionType.String,
	},
	{
		description: 'Emoji del botón, ej. 🎫',
		name: 'emoji',
		type: ApplicationCommandOptionType.String,
	},
];

// Read the look options from an interaction; missing ones are undefined
function readLook(interaction) {
	const o = interaction.options;
	const look = {
		buttonStyle: o.getString('color_boton', false) ?? undefined,
		colour: o.getString('color', false) ?? undefined,
		emoji: o.getString('emoji', false) ?? undefined,
		label: o.getString('boton', false) ?? undefined,
		message: o.getString('mensaje', false) ?? undefined,
		title: o.getString('titulo', false) ?? undefined,
	};
	if (look.message) look.message = look.message.replace(/\\n/g, '\n');
	if (look.colour) {
		let c = look.colour.trim();
		if (!c.startsWith('#')) c = '#' + c;
		if (!/^#[0-9a-fA-F]{6}$/.test(c)) throw new Error('El color debe ser hex de 6 dígitos, por ejemplo #40E0D0');
		look.colour = c.toUpperCase();
	}
	if (look.label) look.label = look.label.slice(0, 80);
	return look;
}

// Build the embed + button row for a panel
function buildPanel({
	buttonStyle, categoryId, colour, emoji, footer, label, message, title,
}) {
	const embed = new EmbedBuilder()
		.setColor(colour || '#40E0D0')
		.setTitle(title || DEFAULT_TITLE)
		.setDescription(message || DEFAULT_MESSAGE)
		.setImage(BANNER)
		.setThumbnail(LOGO)
		.setFooter({ iconURL: LOGO, text: footer || 'Stux Hub' });

	const button = new ButtonBuilder()
		.setCustomId(JSON.stringify({ action: 'create', target: categoryId }))
		.setStyle(BUTTON_STYLES[buttonStyle] ?? ButtonStyle.Primary)
		.setLabel(label || DEFAULT_LABEL)
		.setEmoji(emoji || DEFAULT_EMOJI);

	return {
		components: [new ActionRowBuilder().setComponents(button)],
		embeds: [embed],
	};
}

// Read the saved look back from an existing panel message
function readPanel(msg) {
	const embed = msg.embeds[0];
	const button = msg.components[0]?.components?.[0];
	const custom = JSON.parse(button.customId);
	const styleName = Object.keys(BUTTON_STYLES).find(k => BUTTON_STYLES[k] === button.style);
	const e = button.emoji;
	return {
		buttonStyle: styleName,
		categoryId: custom.target,
		colour: embed?.hexColor ?? undefined,
		emoji: e ? (e.id ? `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>` : e.name) : undefined,
		footer: embed?.footer?.text,
		label: button.label,
		message: embed?.description,
		title: embed?.title,
	};
}

// True when a message is a single-category Stux panel sent by this bot
function isPanel(msg, botId) {
	if (msg.author?.id !== botId) return false;
	const id = msg.components?.[0]?.components?.[0]?.customId;
	if (!id) return false;
	try {
		const data = JSON.parse(id);
		return data.action === 'create' && data.target !== undefined;
	} catch {
		return false;
	}
}

// Find the most recent panel in a channel
async function findPanel(channel, botId) {
	const msgs = await channel.messages.fetch({ limit: 100 });
	return msgs.find(m => isPanel(m, botId)) ?? null;
}

module.exports = {
	buildOpening,
	buildPanel,
	DEFAULT_TICKET_TITLE,
	parseOpening,
	readTicketLook,
	TICKET_OPTIONS,
	DEFAULT_MESSAGE,
	DEFAULT_TITLE,
	findPanel,
	LOOK_OPTIONS,
	readLook,
	readPanel,
};
