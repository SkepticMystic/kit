// exports/node getRequest on real IncomingMessage objects (fresh per op: getRequest adds a 'close' listener)
// WL_MODE: chrome (16 headers) | fetch (6 headers) | check (many shapes, returns the Request's observable header list)
import http from 'node:http';
import net from 'node:net';
export const fresh = true;
const chrome = { host: 'localhost:3000', connection: 'keep-alive', 'cache-control': 'max-age=0', 'sec-ch-ua': '"Chromium";v="130", "Not?A_Brand";v="99"', 'sec-ch-ua-mobile': '?0', 'sec-ch-ua-platform': '"Linux"', 'upgrade-insecure-requests': '1', 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36', accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8', 'sec-fetch-site': 'none', 'sec-fetch-mode': 'navigate', 'sec-fetch-user': '?1', 'sec-fetch-dest': 'document', 'accept-encoding': 'gzip, deflate, br, zstd', 'accept-language': 'en-US,en;q=0.9', cookie: 'a=1; b=2' };
const fetchh = { host: 'localhost:3000', connection: 'keep-alive', accept: '*/*', 'content-type': 'application/json', 'user-agent': 'node', 'accept-encoding': 'gzip, deflate' };
function req(headers, { url = '/items?x=1', method = 'GET', major = 1, extra } = {}) {
	const r = new http.IncomingMessage(new net.Socket());
	r.headers = { ...headers };
	if (extra) extra(r.headers);
	r.url = url; r.method = method; r.httpVersionMajor = major;
	return r;
}
export async function setup(mod) {
	if (process.env.WL_MODE !== 'check') return mod.getRequest;
	return (o) => { const r = mod.getRequest(o); return { url: r.url, method: r.method, headers: [...r.headers] }; };
}
export function cases() {
	const m = process.env.WL_MODE;
	const o = (r) => [{ request: r, base: 'http://localhost:3000' }];
	if (m === 'chrome') return [o(req(chrome))];
	if (m === 'fetch') return [o(req(fetchh))];
	const sym = Symbol.for('nodejs.http2.sensitiveHeaders');
	return [
		o(req(chrome)), o(req(fetchh, { method: 'GET' })),
		o(req({ ...fetchh, 'set-cookie': ['a=1', 'b=2'], 'x-empty': '', '1': 'n', 'x-forwarded-for': '1.1.1.1, 2.2.2.2' })),
		o(req({ ':authority': 'h2.test', ':method': 'GET', ':path': '/x', ':scheme': 'https', accept: '*/*', cookie: 'a=1; b=2', [sym]: ['cookie'] }, { major: 2 })),
		o(req(Object.assign(Object.create(null), { a: '1', b: '2' }))),
		o(req(fetchh, { extra: (h) => Object.defineProperty(h, 'hidden', { value: 'x', enumerable: false }) }))
	];
}
