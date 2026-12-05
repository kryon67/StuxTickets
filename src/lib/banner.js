/* eslint-disable no-console */
const { colours } = require('leeks.js');
const figlet = require('figlet');
const link = require('terminal-link');

module.exports = version => {
	figlet
		.textSync('Stux', { font: 'Banner3' })
		.split('\n')
		.forEach(line => console.log(colours.cyan(line)));
	console.log('');
	figlet
		.textSync('Tickets', { font: 'Banner3' })
		.split('\n')
		.forEach(line => console.log(colours.cyan(line)));
	console.log('');
	console.log(colours.cyanBright(`Stux Tickets v${version}`));
	// Required credit: this bot is a modified version of Discord Tickets (GPL-3.0)
	console.log(colours.cyan(`Based on ${link('Discord Tickets', 'https://github.com/discord-tickets/bot')} by eartharoid (GPL-3.0)`));
	console.log('\n');
};
