// Stux Tickets: user blacklist (users that cannot open tickets).
// Stored in the guild "blocklist" array as "u:<userId>" so no database migration is needed.
const PREFIX = 'u:';

async function list(client, guildId) {
	const guild = await client.prisma.guild.findUnique({
		select: { blocklist: true },
		where: { id: guildId },
	});
	return (guild?.blocklist ?? [])
		.filter(x => typeof x === 'string' && x.startsWith(PREFIX))
		.map(x => x.slice(PREFIX.length));
}

// Drop the cached categories so the new blocklist is used right away
async function refresh(client, guildId) {
	const categories = await client.prisma.category.findMany({
		select: { id: true },
		where: { guildId },
	});
	for (const c of categories) await client.tickets.getCategory(c.id, true);
}

async function write(client, guildId, entries) {
	await client.prisma.guild.update({
		data: { blocklist: entries },
		where: { id: guildId },
	});
	await refresh(client, guildId);
}

async function current(client, guildId) {
	const guild = await client.prisma.guild.findUnique({
		select: { blocklist: true },
		where: { id: guildId },
	});
	return guild?.blocklist ?? [];
}

// returns false when the user was already blacklisted
async function add(client, guildId, userId) {
	const entries = await current(client, guildId);
	if (entries.includes(PREFIX + userId)) return false;
	await write(client, guildId, [...entries, PREFIX + userId]);
	return true;
}

// returns false when the user was not blacklisted
async function remove(client, guildId, userId) {
	const entries = await current(client, guildId);
	if (!entries.includes(PREFIX + userId)) return false;
	await write(client, guildId, entries.filter(x => x !== PREFIX + userId));
	return true;
}

// Is this member blocked by user id? (roles are checked separately)
function isBlockedUser(blocklist, userId) {
	return (blocklist ?? []).includes(PREFIX + userId);
}

module.exports = {
	add,
	isBlockedUser,
	list,
	remove,
};
