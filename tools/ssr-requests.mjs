// The SSR request suite: one entry per request type, used by ssr-pair, ssr-alloc and dev-req.
// Each `make()` returns a fresh Request (built outside the measured window: in production the
// adapter builds it from the socket, which is not kit's respond path).
//
// `remote` needs the remote function's hash: pass the build's meta.json `remotes` (or, in dev, the
// hash of `src/lib/stats.remote.js`, which kit derives from the path relative to the app root).
import { createHash } from 'node:crypto';

export const ORIGIN = 'http://bench.local';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

/** headers a browser sends on a document request, with a logged-in session */
const doc = (extra = {}) => ({
	accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
	'accept-language': 'en-ZA,en;q=0.9',
	'accept-encoding': 'gzip, deflate, br, zstd',
	'user-agent': UA,
	'sec-fetch-dest': 'document',
	'sec-fetch-mode': 'navigate',
	cookie: 'session=s3cr3t-session; theme=dark; visits=3; _ga=GA1.2.1234567890.1700000000; _gid=GA1.2.987654321.1700000000',
	'x-request-id': 'req-0001',
	...extra
});
const fetch_h = (extra = {}) => ({
	accept: '*/*',
	'accept-language': 'en-ZA,en;q=0.9',
	'user-agent': UA,
	'sec-fetch-dest': 'empty',
	'sec-fetch-mode': 'cors',
	cookie: 'session=s3cr3t-session; theme=dark; visits=3; _ga=GA1.2.1234567890.1700000000',
	'x-request-id': 'req-0001',
	...extra
});

const MEMBER = '0b7e3a9c-5d1f-4e2a-9c3b-7d8e9f0a1b2c';

/** kit's remote id for src/lib/stats.remote.js (hash of the path relative to the app root) — same as utils/hash.js */
export function remote_hash_for(file = 'src/lib/stats.remote.js') {
	// kit's hash(): djb2 over UTF-16 code units, base36 of the unsigned result
	let h = 5381;
	for (let i = file.length - 1; i >= 0; i--) h = (h * 33) ^ file.charCodeAt(i);
	return (h >>> 0).toString(36);
}

/**
 * @param {{ remotes?: Record<string, string> }} [meta]
 * @returns {{ name: string, what: string, make: () => Request }[]}
 */
export function suite(meta = {}) {
	const remote_id = Object.keys(meta.remotes ?? {})[0] ?? remote_hash_for();
	const get = (path, headers) => () => new Request(ORIGIN + path, { headers });
	return [
		{ name: 'home', what: 'GET / — simple page, root layout server load only', make: get('/', doc()) },
		{ name: 'items', what: 'GET /items — page server load returning 200 nested items with Dates (devalue uneval into HTML)', make: get('/items', doc()) },
		{ name: 'items-data', what: 'GET /items/__data.json — client-side navigation data request (devalue stringify), layout not invalidated', make: get('/items/__data.json?x-sveltekit-invalidated=01', fetch_h()) },
		{ name: 'blog', what: 'GET /blog/[slug] — universal +page.js fetches an internal +server.js JSON endpoint (subrequest, serialized fetch)', make: get('/blog/hello-world', doc()) },
		{ name: 'api-items', what: 'GET /api/items?limit=20 — +server.js JSON endpoint', make: get('/api/items?limit=20', fetch_h({ accept: 'application/json' })) },
		{ name: 'api-small', what: 'GET /api/v1/resource-17 — tiny +server.js endpoint (framework overhead), among 25 sibling endpoints', make: get('/api/v1/resource-17?q=x', fetch_h({ accept: 'application/json' })) },
		{
			name: 'action',
			what: 'POST /login?/login — native form action (urlencoded), sets a cookie, re-renders the page with `form`',
			make: () =>
				new Request(ORIGIN + '/login?/login', {
					method: 'POST',
					headers: doc({ origin: ORIGIN, 'content-type': 'application/x-www-form-urlencoded', 'sec-fetch-mode': 'navigate' }),
					body: 'email=ada%40example.com&password=correct-horse-battery'
				})
		},
		{
			name: 'action-enh',
			what: 'POST /login?/login — use:enhance action (accept: application/json, x-sveltekit-action), devalue-serialized result',
			make: () =>
				new Request(ORIGIN + '/login?/login', {
					method: 'POST',
					headers: fetch_h({ origin: ORIGIN, accept: 'application/json', 'x-sveltekit-action': 'true', 'content-type': 'application/x-www-form-urlencoded' }),
					body: 'email=ada%40example.com&password=short'
				})
		},
		{ name: 'redirect', what: 'GET /old-home — server load throws redirect(307)', make: get('/old-home?from=nav', doc()) },
		{ name: 'not-found', what: 'GET /no/such/page — 404 rendered through root layout + +error.svelte', make: get('/no/such/page', doc()) },
		{ name: 'cookies', what: 'GET /prefs?theme=dark — load reads cookies, sets two cookies', make: get('/prefs?theme=dark', doc()) },
		{ name: 'stream', what: 'GET /stream — server load returns a promise that is still pending after render (streamed chunk)', make: get('/stream', doc()) },
		{ name: 'remote-ssr', what: 'GET /dashboard — page awaits a remote query during async SSR (result serialized into the page)', make: get('/dashboard', doc()) },
		{ name: 'remote-query', what: 'GET /_app/remote/<id>/get_stats — remote query endpoint', make: get(`/_app/remote/${remote_id}/get_stats`, fetch_h({ 'x-sveltekit-pathname': '/dashboard', 'x-sveltekit-search': '' })) },
		{ name: 'gen-member', what: 'GET /org/acme/team-17/<uuid> — group + param layouts (3 server loads), 2 matchers, deep in the route list', make: get(`/org/acme/team-17/${MEMBER}`, doc()) },
		{ name: 'gen-rest', what: 'GET /guides/a/b/c — rest param route in a group', make: get('/guides/getting-started/install/linux', doc()) },
		{ name: 'gen-static', what: 'GET /admin/section-33 — static page under a group layout with a server load', make: get('/admin/section-33', doc()) }
	];
}

/**
 * Response fingerprint for cross-variant equality. Normalises what is legitimately random per
 * request: the CSP nonce (`nonce-XXX` in the CSP headers, `nonce="XXX"` in the HTML, and the same
 * value wherever else it appears). With `assets: true`, also hashed asset file names
 * (`_app/immutable/.../name.HASH.ext`), which differ between variants whose kit *client* runtime
 * differs. Returns { hash, status, headers, body } (body as normalised text).
 * @param {Response} res
 * @param {Uint8Array} bytes
 */
export function fingerprint(res, bytes, { assets = false } = {}) {
	let body = new TextDecoder().decode(bytes);
	const headers = [...res.headers].map(([k, v]) => [k, v]);
	const nonces = new Set();
	for (const [k, v] of headers) {
		if (k.startsWith('content-security-policy')) for (const m of v.matchAll(/'nonce-([^']+)'/g)) nonces.add(m[1]);
	}
	for (const m of body.matchAll(/nonce="([^"]+)"/g)) nonces.add(m[1]);
	const norm = (s) => {
		for (const n of nonces) s = s.split(n).join('NONCE');
		if (assets) s = s.replace(/(_app\/immutable\/[\w/-]*?[\w-]+)\.[\w-]{8}\.(js|css)/g, '$1.HASH.$2');
		return s;
	};
	body = norm(body);
	const h = headers.map(([k, v]) => `${k}: ${norm(v)}`).sort();
	const hash = createHash('sha1').update(String(res.status)).update('\0').update(h.join('\n')).update('\0').update(body).digest('hex').slice(0, 16);
	return { hash, status: res.status, headers: h, body };
}
