// prints status/size/key headers per request type for a build variant
import path from 'node:path';
import fs from 'node:fs';
import { suite } from '../tools/ssr-requests.mjs';
const v = process.argv[2];
const dir = path.resolve('out/ssr-builds', v);
const meta = JSON.parse(fs.readFileSync(dir + '/meta.json', 'utf8'));
const { server } = await import(dir + '/server/bench-server.js');
await server.init({ env: {} });
for (const t of suite(meta)) {
	const r = await server.respond(t.make(), { getClientAddress: () => '127.0.0.1' });
	const b = await r.text();
	console.log(t.name.padEnd(13), r.status, String(b.length).padStart(7), (r.headers.get('content-security-policy') ?? '-').slice(0, 60), '|', (r.headers.get('content-security-policy-report-only') ?? '-').slice(0, 30));
}
