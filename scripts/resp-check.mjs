// Compare responses of two builds per request type; normalise nonces, and (with --assets) hashed asset names. Prints identical / differing lines.
import path from 'node:path'; import fs from 'node:fs';
import { suite, fingerprint } from '../tools/ssr-requests.mjs';
const [a, b, ...rest] = process.argv.slice(2); const assets = rest.includes('--assets');
const load = async (v) => { const dir = path.resolve('out/ssr-builds', v); const meta = JSON.parse(fs.readFileSync(dir + '/meta.json', 'utf8')); const { server } = await import(dir + '/server/bench-server.js'); await server.init({ env: {} }); return { server, meta }; };
const A = await load(a), B = await load(b);
const fp = async (s, t) => { const r = await s.server.respond(t.make(), { getClientAddress: () => '127.0.0.1' }); const bytes = new Uint8Array(await r.arrayBuffer()); return fingerprint(r, bytes, { assets }); };
let bad = 0;
for (const t of suite(A.meta)) {
	const x = await fp(A, t), y = await fp(B, t);
	const N = (r) => (r.status + '\n' + JSON.stringify(r.headers) + '\n' + r.body).replace(/_app\/immutable\/[\w\/.-]+?\.(js|css)/g, '_app/immutable/ASSET.$1'); const same = x.hash === y.hash || (assets && N(x) === N(y)); if (!same) bad++;
	console.log(t.name.padEnd(13), same ? (x.hash === y.hash ? 'identical' : 'identical after hashed _app/immutable names') : 'DIFF');
	if (!same) { const xs = N(x).split('\n'), ys = N(y).split('\n'); const i = xs.findIndex((l, k) => l !== ys[k]); console.log('  A:', xs[i]?.slice(0, 200), '\n  B:', ys[i]?.slice(0, 200)); }
}
console.log(bad ? `${bad} differ` : 'all identical');
