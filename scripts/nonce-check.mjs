// For csp variants: raw (un-normalised) equality base vs branch, nonce presence/freshness, header-nonce == body-nonce
import path from 'node:path'; import fs from 'node:fs';
import { suite } from '../tools/ssr-requests.mjs';
const load = async (v) => { const dir = path.resolve('out/ssr-builds', v); const meta = JSON.parse(fs.readFileSync(dir + '/meta.json', 'utf8')); const { server } = await import(dir + '/server/bench-server.js'); await server.init({ env: {} }); return { server, meta }; };
const get = async (S, t) => { const r = await S.server.respond(t.make(), { getClientAddress: () => '127.0.0.1' }); const body = await r.text(); return { r, body, h: JSON.stringify([...r.headers]) }; };
const nonces = (x) => new Set([...(x.h + x.body).matchAll(/nonce[-=]\\?"?([A-Za-z0-9+/=]{20,24})/g)].map((m) => m[1]));
const [v, ...branches] = process.argv.slice(2);
const types = ['home', 'items', 'blog', 'action', 'not-found', 'stream', 'remote-ssr', 'gen-member'];
const base = await load('base-' + v);
for (const b of branches) {
	const B = await load(`${b}-${v}`);
	for (const t of suite(base.meta).filter((t) => types.includes(t.name))) {
		const [x1, x2, y1, y2] = [await get(base, t), await get(base, t), await get(B, t), await get(B, t)];
		const n = [x1, x2, y1, y2].map((x) => nonces(x));
		const norm = (x, s) => { let h = x.h + '\n' + x.body; for (const k of s) h = h.split(k).join('N'); return h; };
		const same = norm(x1, n[0]) === norm(y1, n[2]) && norm(x2, n[1]) === norm(y2, n[3]);
		const fresh = n[2].size === 0 ? 'no-nonce' : [...n[2]].every((k) => !n[3].has(k)) ? 'fresh' : 'REUSED';
		const hdr_eq_body = n[2].size <= 1 ? 'one-value' : 'MULTI:' + n[2].size;
		const raw_eq = x1.h + x1.body === y1.h + y1.body;
		console.log(`${v} ${b} ${t.name.padEnd(11)} identical-modulo-nonce:${same} base-nonces:${n[0].size} branch-nonces:${n[2].size} ${fresh} ${hdr_eq_body} raw-identical:${raw_eq}`);
	}
}
