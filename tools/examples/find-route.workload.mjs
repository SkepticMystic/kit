// fn-pair workload for packages/kit/src/utils/routing.js `find_route` — the server's route matching
// (respond.js calls it once per request with manifest.routes). Routes: the SSR fixture's 160 route
// ids in manifest (kit-sorted) order, parsed with the module's *own* parse_route_id, and the
// fixture's three param matchers (wrapped by the same repo's defineParams). Paths: the request suite's paths plus a few misses.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const BUILD = path.join(import.meta.dirname, '../../out/ssr-builds/base/server/bench-server.js');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PATHS = [
	'/',
	'/items',
	'/blog/hello-world',
	'/api/items',
	'/api/v1/resource-17',
	'/login',
	'/old-home',
	'/prefs',
	'/stream',
	'/dashboard',
	'/org/acme/team-17/0b7e3a9c-5d1f-4e2a-9c3b-7d8e9f0a1b2c',
	'/org/acme/team-03',
	'/guides/getting-started/install/linux',
	'/admin/section-33',
	'/reports/r12/2025',
	'/landing-24',
	'/no/such/page',
	'/org/ACME/team-17/not-a-uuid'
];

/** @param {any} mod  the imported module (A's or B's routing.js) */
export async function setup(mod, exp, ctx) {
	// kit 3 matchers are Standard Schema objects: wrap plain functions with this side's own helper
	const params = await import(pathToFileURL(path.resolve(path.dirname(ctx.file), '../exports/params/index.js')).href);
	const ids = [...fs.readFileSync(BUILD, 'utf8').matchAll(/^\t\t\tid: "([^"]+)",$/gm)].map((m) => m[1]);
	ctx.routes = ids.map((id) => ({ id, ...mod.parse_route_id(id) }));
	ctx.matchers = params.defineParams({
		uuid: (p) => (UUID.test(p) ? p : undefined),
		numeric: (p) => (/^\d+$/.test(p) ? Number(p) : undefined),
		lowercase: (p) => (/^[a-z-]+$/.test(p) ? p : undefined)
	});
	return mod[exp];
}

export function cases(ctx) {
	return PATHS.map((p) => [p, ctx.routes, ctx.matchers]);
}
