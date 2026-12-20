// shared.js parse_remote_arg; arguments are made by the same side's own stringify_remote_arg
import { pathToFileURL } from 'node:url';
import path from 'node:path';
class Amount { constructor(n) { this.n = n; } }
const mode = process.env.WL_MODE ?? 'all';
export async function setup(mod, exp, ctx) {
	const t = await import(pathToFileURL(path.resolve(path.dirname(ctx.file), 'app/internal/transport.js')).href);
	t.init_transport(mode === 'custom' || mode === 'all' ? { Amount: { encode: (v) => v instanceof Amount && v.n, decode: (n) => new Amount(n) } } : {});
	ctx.mod = mod;
	return mod.parse_remote_arg;
}
export function cases(ctx) {
	const s = ctx.mod.stringify_remote_arg;
	const by = {
		obj: { id: 17, page: 3 },
		str: 'hello world',
		set: { filter: new Set(['a', 'b', 'c']), sort: 'asc' },
		custom: { amount: new Amount(42) },
		map: new Map([['k', { x: 1 }], ['j', new Set([1, 2])]]),
		date: { d: new Date(86400000), u: undefined, n: [1, null, -0] }
	};
	if (mode !== 'all') return [[s(by[mode])]];
	return [...Object.values(by).map((v) => [s(v)]), [''], [s(undefined)]];
}
