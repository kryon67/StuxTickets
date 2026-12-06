const fastify = require('fastify')({ trustProxy: process.env.HTTP_TRUST_PROXY === 'true' });
const { short } = require('leeks.js');
const { join } = require('path');
const { files } = require('node-dir');
const { getPrivilegeLevel } = require('./lib/users');
const { format } = require('util');

process.env.ORIGIN = process.env.HTTP_INTERNAL || process.env.HTTP_EXTERNAL;

module.exports = async client => {
	// for file uploads
	fastify.register(require('@fastify/multipart'), { limits: { fileSize: 2 ** 27 } }); // 128 MiB

	// cookies plugin, must be registered before oauth2 since oauth2@7.2.0
	fastify.register(require('@fastify/cookie'));

	// jwt plugin
	fastify.register(require('@fastify/jwt'), {
		cookie: {
			cookieName: 'token',
			signed: false,
		},
		secret: process.env.ENCRYPTION_KEY,
	});

	// Activate Sentry if SENTRY_DNS is set
	if (process.env.SENTRY_DSN) {
		const Sentry = require('@sentry/node');
		Sentry.setupFastifyErrorHandler(fastify);
	}

	// auth
	fastify.decorate('authenticate', async (req, res) => {
		try {
			const data = await req.jwtVerify();
			if (data.expiresAt < Date.now()) throw 'expired';
			if (data.createdAt < new Date(process.env.INVALIDATE_TOKENS).getTime()) throw 'expired';
		} catch (error) {
			return res.code(401).send({
				error: 'Unauthorised',
				message: error === 'expired' ? 'Your token has expired; please re-authenticate.' : 'You are not authenticated.',
				statusCode: 401,
			});
		}
	});

	fastify.decorate('isMember', async (req, res) => {
		try {
			const userId = req.user.id;
			const guildId = req.params.guild;
			const guild = client.guilds.cache.get(guildId);
			if (!guild) {
				return res.code(404).send({
					error: 'Not Found',
					message: 'The requested resource could not be found.',
					statusCode: 404,

				});
			}
			const guildMember = await guild.members.fetch(userId);
			if (!guildMember) {
				return res.code(403).send({
					error: 'Forbidden',
					message: 'You are not permitted for this action.',
					statusCode: 403,

				});
			}
		} catch (err) {
			res.send(err);
		}
	});

	fastify.decorate('isAdmin', async (req, res) => {
		try {
			const userId = req.user.id;
			const guildId = req.params.guild;
			const guild = client.guilds.cache.get(guildId);
			if (!guild) {
				return res.code(404).send({
					error: 'Not Found',
					message: 'The requested resource could not be found.',
					statusCode: 404,

				});
			}
			if (client.banned_guilds.has(guildId)) {
				return res.code(451).send({
					error: 'Unavailable For Legal Reasons',
					message: 'This guild has been banned for breaking the terms of service.',
					statusCode: 451,
				});
			}
			if (!req.user.service && !req.user.scopes?.includes('applications.commands.permissions.update')) {
				return res.code(401).send({
					elevate: 'admin',
					error: 'Unauthorised',
					message: 'Extra scopes required; reauthenticate.',
					statusCode: 401,
				});
			}
			const guildMember = await guild.members.fetch(userId);
			const isAdmin = await getPrivilegeLevel(guildMember) >= 2;
			if (!isAdmin) {
				return res.code(403).send({
					error: 'Forbidden',
					message: 'You are not permitted for this action.',
					statusCode: 403,

				});
			}
		} catch (err) {
			res.send(err);
		}
	});

	// body processing
	fastify.addHook('preHandler', (req, res, done) => {
		if (req.body && typeof req.body === 'object') {
			for (const prop in req.body) {
				if (typeof req.body[prop] === 'string') {
					req.body[prop] = req.body[prop].trim();
				}
			}
		}
		done();
	});

	// logging
	fastify.addHook('onResponse', (req, res, done) => {
		done();
		const status = (res.statusCode >= 500
			? '&4'
			: res.statusCode >= 400
				? '&6'
				: res.statusCode >= 300
					? '&3'
					: res.statusCode >= 200
						? '&2'
						: '&f') + res.statusCode;
		let responseTime = res.elapsedTime.toFixed(2);
		responseTime = (responseTime >= 100
			? '&c'
			: responseTime >= 10
				? '&e'
				: '&a') + responseTime + 'ms';
		const level = req.routeOptions.url === '/status'
			? 'debug'
			: req.routeOptions.url === '/*'
				? 'verbose'
				: 'info';
		client.log[level].http(
			format(
				short(`${req.id} ${req.ip} ${req.method} %s &m-+>&r ${status}&b in ${responseTime}`),
				req.url,
			),
		);
		done();
	});

	fastify.addHook('onError', async (req, res, err) => client.log.error.http(req.id, err));

	// route loading
	const dir = join(__dirname, '/routes');
	files(dir, {
		exclude: /^\./,
		match: /.js$/,
		sync: true,
	}).forEach(file => {
		const path = file
			.substring(0, file.length - 3) // remove `.js`
			.substring(dir.length) // remove higher directories
			.replace(/\\/g, '/') // replace `\` with `/` because Windows is stupid
			.replace(/\[(\w+)\]/gi, ':$1') // convert [] to :
			.replace('/index', '') || '/'; // remove index
		const route = require(file);

		Object.keys(route).forEach(method => fastify.route({
			config: { client },
			method: method.toUpperCase(),
			path,
			...route[method](fastify),
		})); // register route
	});

	const { handler } = await import('@discord-tickets/settings/build/handler.js');

	// https://stackoverflow.com/questions/72317071/how-to-set-up-fastify-correctly-so-that-sveltekit-works-fine
	// Stux: add an "Editar mensaje del ticket" button to the settings pages
	const STUX_SCRIPT = `<script>(function(){
	var id='stux-edit-opening';
	function tickBl(){
		var g=location.pathname.match(/\\/settings\\/(\\d{17,20})/);
		var el=document.getElementById('stux-blacklist');
		if(!g){ if(el) el.remove(); return; }
		if(!el){
			el=document.createElement('a'); el.id='stux-blacklist';
			el.textContent='🚫 Blacklist de tickets';
			el.style.cssText='position:fixed;left:18px;bottom:18px;z-index:99999;padding:12px 18px;border-radius:10px;font:600 14px system-ui,sans-serif;color:#071012;text-decoration:none;background:linear-gradient(90deg,#40E0D0,#8C64DC);box-shadow:0 6px 20px rgba(0,0,0,.35)';
			document.body.appendChild(el);
		}
		el.href='/stux/blacklist?guild='+g[1];
	}
	function tick(){
		tickBl();
		var m=location.pathname.match(/\\/(\\d{17,20})\\/categories\\/(\\d+)/);
		var el=document.getElementById(id);
		if(!m){ if(el) el.remove(); return; }
		var href='/stux/editar?guild='+m[1]+'&category='+m[2];
		if(!el){
			el=document.createElement('a'); el.id=id;
			el.textContent='✏️ Editar mensaje al abrir ticket';
			el.style.cssText='position:fixed;right:18px;bottom:18px;z-index:99999;padding:12px 18px;border-radius:10px;font:600 14px system-ui,sans-serif;color:#071012;text-decoration:none;background:linear-gradient(90deg,#40E0D0,#8C64DC);box-shadow:0 6px 20px rgba(0,0,0,.35)';
			document.body.appendChild(el);
		}
		el.href=href;
	}
	setInterval(tick,700); document.addEventListener('DOMContentLoaded',tick);
})();</script>`;

	// Buffer HTML pages from the settings app and add the script before </body>
	function injectHtml(raw) {
		const write = raw.write.bind(raw);
		const end = raw.end.bind(raw);
		const writeHead = raw.writeHead.bind(raw);
		let head = null;
		const chunks = [];
		const isHtml = () => {
			const type = String((head?.headers && (head.headers['content-type'] || head.headers['Content-Type'])) || raw.getHeader('content-type') || '');
			const enc = String((head?.headers && (head.headers['content-encoding'] || head.headers['Content-Encoding'])) || raw.getHeader('content-encoding') || '');
			return type.includes('text/html') && !enc;
		};
		raw.writeHead = (status, ...rest) => {
			let headers = rest.find(x => x && typeof x === 'object');
			if (Array.isArray(headers)) headers = Object.fromEntries(headers.reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []));
			head = { headers: headers || {}, status };
			return raw;
		};
		raw.write = (chunk, ...rest) => {
			if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, typeof rest[0] === 'string' ? rest[0] : 'utf8'));
			const cb = rest.find(x => typeof x === 'function');
			if (cb) cb();
			return true;
		};
		raw.end = (chunk, ...rest) => {
			if (chunk && typeof chunk !== 'function') chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, typeof rest[0] === 'string' ? rest[0] : 'utf8'));
			let body = Buffer.concat(chunks);
			const headers = { ...(head?.headers || {}) };
			const status = head?.status ?? raw.statusCode;
			if (status === 200 && body.length && isHtml()) {
				const html = body.toString('utf8');
				const i = html.lastIndexOf('</body>');
				body = Buffer.from(i >= 0 ? html.slice(0, i) + STUX_SCRIPT + html.slice(i) : html + STUX_SCRIPT, 'utf8');
				for (const k of Object.keys(headers)) if (k.toLowerCase() === 'content-length') delete headers[k];
				if (raw.hasHeader('content-length')) raw.removeHeader('content-length');
				headers['content-length'] = body.length;
			}
			if (head) writeHead(head.status, headers);
			if (body.length) write(body);
			return end();
		};
	}

	// https://stackoverflow.com/questions/72317071/how-to-set-up-fastify-correctly-so-that-sveltekit-works-fine
	fastify.all('/*', {}, (req, res) => {
		if (req.method === 'GET' && String(req.headers.accept || '').includes('text/html')) {
			try {
				injectHtml(res.raw);
			} catch (error) {
				client.log.error.http(error);
			}
		}
		return handler(req.raw, res.raw, () => {
		});
	});

	// start the fastify server
	fastify.listen({
		host: process.env.HTTP_HOST,
		port: process.env.HTTP_PORT,
	}, (err, addr) => {
		if (err) {
			client.log.error.http(err);
		} else {
			client.log.success.http(`Listening at ${addr}`);
		}
	});

	process.on('sveltekit:error', ({
		error,
		errorId,
	}) => {
		client.log.error.http(`SvelteKit ${errorId} ${error}`);
	});
};
