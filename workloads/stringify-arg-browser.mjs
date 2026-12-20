// shared.js stringify_remote_arg with Buffer removed (browser branch of base64_encode)
import { pathToFileURL } from 'node:url';
import path from 'node:path';
export async function setup(mod, exp, ctx) {
	const t = await import(pathToFileURL(path.resolve(path.dirname(ctx.file), 'app/internal/transport.js')).href);
	t.init_transport({});
	delete globalThis.Buffer;
	return mod.stringify_remote_arg;
}
const filter = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`field_${i}`, `value ${i}`]));
export function cases() {
	return process.env.WL_MODE === 'filter' ? [[filter]] : [[{ id: 17, page: 3 }]];
}
