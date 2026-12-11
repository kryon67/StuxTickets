/**
 * Stux Tickets: default settings for new servers.
 * The database defaults come from the original migrations, so the
 * Stux branding (colours, footer, language) is filled in here when a
 * server's settings row is created.
 */

const STUX_DEFAULTS = {
	errorColour: '#FF5A6E',
	footer: 'Stux Hub',
	locale: 'en-GB',
	primaryColour: '#40E0D0',
	successColour: '#34E880',
};

// Only fill values the code did not set itself
const withDefaults = data => {
	const out = { ...data };
	for (const [key, value] of Object.entries(STUX_DEFAULTS)) {
		if (out[key] === undefined) out[key] = value;
	}
	return out;
};

module.exports = async (params, next) => {
	if (params.model === 'Guild') {
		if (params.action === 'create' && params.args?.data) {
			params.args.data = withDefaults(params.args.data);
		} else if (params.action === 'upsert' && params.args?.create) {
			params.args.create = withDefaults(params.args.create);
		}
	}
	return next(params);
};

module.exports.STUX_DEFAULTS = STUX_DEFAULTS;
