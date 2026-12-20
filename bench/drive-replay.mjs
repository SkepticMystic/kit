// node --import instr.mjs drive-replay.mjs <capture prefix> <pages dir>   (cwd = app)
// Function-level replay on inputs captured from a real build of the fixture:
//   list_features over every route (tracked_features {} as in the real build, and with a tracked chunk),
//   find_server_assets on the build's own call arguments, crawl() on the prerendered pages.
// 20 passes per window, 5 windows (first 3 passes warm-up); results hashed to compare variants.
import fs from 'node:fs'; import path from 'node:path'; import v8 from 'node:v8'; import crypto from 'node:crypto'; import { pathToFileURL } from 'node:url';
const B = globalThis.__bench; const app = process.cwd();
const kit = fs.realpathSync(path.join(app, 'node_modules/@sveltejs/kit')) + '/src';
const imp = (p) => import(pathToFileURL(path.join(kit, p)).href);
const cap0 = v8.deserialize(fs.readFileSync(process.argv[2] + '.0')); const cap1 = v8.deserialize(fs.readFileSync(process.argv[2] + '.1'));
const sha1 = (x) => crypto.createHash('sha1').update(x).digest('hex');
const P = 20;
async function bench(name, pass, extra) {
	for (let i = 0; i < 3; i++) pass();
	for (let w = 0; w < 5; w++) await B.win(name, () => { for (let i = 0; i < P; i++) pass(); }, { passes: P, w, ...extra });
}
{ // list_features
	const { __bench_list_features: lf } = await imp('core/postbuild/analyse.js');
	const { ids, manifest_data, server_manifest } = cap1.lf;
	// tracked: the hooks.server chunk (reached by every route) -> 'read', and a few others -> other features
	const keys = Object.keys(server_manifest);
	const tracked_a = { [server_manifest[manifest_data.hooks.server].file]: ['read'] };
	const tracked_b = { ...tracked_a, ...Object.fromEntries(keys.filter((_, i) => i % 11 === 3).map((k, i) => [server_manifest[k].file, ['f' + (i % 3)]])) };
	for (const [label, tracked] of [['untracked', {}], ['tracked_one', tracked_a], ['tracked_many', tracked_b]]) {
		const pass = () => { let n = 0; for (const id of ids) n += lf({ id }, manifest_data, server_manifest, tracked).length; return n; };
		const out = ids.map((id) => lf({ id }, manifest_data, server_manifest, tracked));
		B.rec({ kind: 'result', name: 'list_features.' + label, hash: sha1(JSON.stringify(out)), routes: ids.length, with_features: out.filter((o) => o.length).length, chunks: Object.keys(server_manifest).length });
		await bench('replay.list_features.' + label, pass);
	}
}
{ // find_server_assets
	const { __bench_fsa: fsa } = await imp('core/generate_manifest/find_server_assets.js');
	const calls = cap0.fsa;
	const out = calls.map((a) => [...fsa(...a)]);
	B.rec({ kind: 'result', name: 'find_server_assets', hash: sha1(JSON.stringify(out)), calls: calls.length, assets: out.map((o) => o.length), chunks: Object.keys(calls[0][0].server_manifest).length, entries: calls[0][1].length });
	await bench('replay.find_server_assets', () => { for (const a of calls) fsa(...a); }, { calls: calls.length });
	// the fixture's server code imports no assets: inject assets into every 5th chunk (and css into some) to compare order/content on this graph
	const inj = calls.map((a) => { const c = structuredClone(a); const m = c[0].server_manifest; Object.keys(m).forEach((k, i) => { if (i % 5 === 0) m[k].assets = ['assets/a' + i + '.png', 'assets/shared' + (i % 4) + '.woff2']; if (i % 9 === 0) m[k].css = ['assets/c' + i + '.css']; }); return c; });
	const out2 = inj.map((a) => [...fsa(...a)]);
	B.rec({ kind: 'result', name: 'find_server_assets.injected', hash: sha1(JSON.stringify(out2)), assets: out2.map((o) => o.length) });
	await bench('replay.find_server_assets.injected', () => { for (const a of inj) fsa(...a); }, { calls: inj.length });
}
{ // crawl
	const { __bench_crawl: crawl } = await imp('core/postbuild/crawl.js');
	const pages = fs.readdirSync(process.argv[3]).sort().map((f) => [f, fs.readFileSync(path.join(process.argv[3], f), 'utf8')]);
	const out = pages.map(([f, html]) => { const r = crawl(html, '/' + f.replace('.html', '')); return [r.ids, r.hrefs, r.invalid]; });
	B.rec({ kind: 'result', name: 'crawl', hash: sha1(JSON.stringify(out)), pages: pages.map(([f, h]) => [f, h.length, h.split('<!--').length - 1]) });
	await bench('replay.crawl', () => { for (const [f, html] of pages) crawl(html, '/' + f.replace('.html', '')); }, { pages: pages.length });
}
