// node --import ./instr.mjs drive-sync.mjs   (cwd = app)   env BENCH_MODE, BENCH_OUT
// 1) first sync in this process (what `svelte-kit sync` / dev start does), per-step windows
// 2) 6 more sync.create (warm) + create_manifest_data
// 3) dev-watcher events via sync.update on a +page.svelte, a +layout.svelte (route group), a +page.server.js, a page-options toggle
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
const app = process.cwd();
const B = globalThis.__bench;
const kit = fs.realpathSync(path.join(app, 'node_modules/@sveltejs/kit')) + '/src';
const imp = (p) => import(pathToFileURL(path.join(kit, p)).href);
const vite = await import(pathToFileURL(path.join(fs.realpathSync(path.join(app, 'node_modules/vite')), 'dist/node/index.js')).href);
const { extract_svelte_config, load_vite_config } = await imp('core/config/index.js');
let config, root, sync, create_manifest_data, write_tsconfig, write_all_types, write_app_types;

function tree_hash(dirs) {
	const files = [];
	const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files.push(p); } };
	for (const d of dirs) if (fs.existsSync(d)) walk(d);
	files.sort();
	const lines = files.map((f) => path.relative(app, f) + ' ' + crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex'));
	return { digest: crypto.createHash('sha1').update(lines.join('\n')).digest('hex'), n: lines.length, lines };
}
const HASH_DIRS = [path.join(app, '.svelte-kit'), path.join(app, 'node_modules/$app')];
const sig = () => tree_hash(HASH_DIRS);

let vite_config;
await B.win('first.total', async () => {
	await B.win('first.load_config', async () => { vite_config = await load_vite_config(undefined, undefined, undefined, vite); });
	config = extract_svelte_config(vite_config);
	root = vite_config.root;
	await B.win('first.import_sync_modules', async () => {
		sync = await imp('core/sync/sync.js');
		create_manifest_data = (await imp('core/sync/create_manifest_data/index.js')).default;
		({ write_tsconfig } = await imp('core/sync/write_tsconfig/index.js'));
		({ write_all_types } = await imp('core/sync/write_types/index.js'));
		({ write_app_types } = await imp('core/sync/write_app_types.js'));
	});
	await B.win('first.init_typescript', async () => { if (sync.init_typescript) await sync.init_typescript(); });
	await B.win('first.write_tsconfig', () => write_tsconfig(config, root));
	const md = await B.win('first.create_manifest_data', () => create_manifest_data(config, root));
	await B.win('first.write_all_types', () => write_all_types(config, md, root));
	await B.win('first.write_app_types', () => write_app_types(config, md, root));
});
let manifest_data = create_manifest_data(config, root);
const first = sig();
B.rec({ kind: 'hash', name: 'after_first_sync', digest: first.digest, n: first.n });

// ---- 2) warm
for (let i = 0; i < 6; i++) {
	await B.win('warm.create_manifest_data', () => create_manifest_data(config, root), { i });
	await B.win('warm.sync.create', () => sync.create(config, root, manifest_data, false), { i });
}
const warm = sig();
B.rec({ kind: 'hash', name: 'after_warm', digest: warm.digest, n: warm.n });

// ---- 3) dev watcher events
const R = path.join(app, 'src/routes');
const find_one = (names) => names.map((n) => path.join(R, n)).find((p) => fs.existsSync(p));
const events = [
	['page.svelte', path.join(R, '(app)/admin/section-01/+page.svelte'), (t, i) => t + `\n<!-- b${i} -->\n`],
	['layout.svelte', path.join(R, '(app)/+layout.svelte'), (t, i) => t + `\n<!-- b${i} -->\n`],
	['page.server.js', path.join(R, '(app)/admin/section-00/+page.server.js'), (t, i) => t + `\n// b${i}\n`],
	['page.js', find_one(['blog/[slug]/+page.js']), (t, i) => t + `\n// b${i}\n`]
];
const hashes = [];
for (const [name, file, mutate] of events) {
	const orig = fs.readFileSync(file, 'utf8');
	for (let i = 0; i < 4; i++) {
		fs.writeFileSync(file, mutate(orig, i));
		const ok = await B.win('update.' + name, () => sync.update(config, manifest_data, file, root), { i });
		if (!ok) B.rec({ kind: 'note', msg: 'update returned false for ' + name });
	}
	fs.writeFileSync(file, orig);
	const h = sig(); hashes.push([name, h.digest]);
	B.rec({ kind: 'hash', name: 'after_update_' + name, digest: h.digest, n: h.n });
}
// page-option toggle: add `export const prerender = true` to a +page.server.js, update, then restore, update
{
	const file = path.join(R, '(app)/admin/section-04/+page.server.js');
	const orig = fs.readFileSync(file, 'utf8');
	fs.writeFileSync(file, orig + '\nexport const prerender = true;\n');
	await B.win('update.option_toggle_on', () => sync.update(config, manifest_data, file, root));
	let h = sig(); B.rec({ kind: 'hash', name: 'after_option_on', digest: h.digest, n: h.n });
	fs.writeFileSync(file, orig);
	await B.win('update.option_toggle_off', () => sync.update(config, manifest_data, file, root));
	h = sig(); B.rec({ kind: 'hash', name: 'after_option_off', digest: h.digest, n: h.n });
}
if (process.env.BENCH_DUMP_TREE) fs.writeFileSync(process.env.BENCH_DUMP_TREE, sig().lines.join('\n') + '\n');
