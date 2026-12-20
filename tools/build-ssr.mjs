#!/usr/bin/env node
// build-ssr: build the SSR fixture (apps/ssr) against one kit repo's packages/kit, keep the server output.
//
//   node tools/build-ssr.mjs <variant-name> <kit-repo-path>      e.g.  base kit
//                                                                      mine kit-wt/mine
//   [--keep-work]  keep out/ssr-work/<variant>/app (the temp app; dev-req.mjs makes its own)
//
// Takes the bench lock itself (re-execs under `flock .bench.lock nice -n 5` unless an ancestor
// already holds it).
//
// How the variant's kit is wired in: a temp copy of the app at out/ssr-work/<variant>/app whose
// node_modules holds
//   - @sveltejs/kit   a real directory: package.json + a COPY of <repo>/packages/kit/src (spec files
//                     and test fixtures dropped) + symlinked types/. A copy, not a symlink: Vite
//                     resolves symlinks to their real path, and kit's own `import 'vite' / 'svelte'`
//                     would then resolve from <repo>/packages/kit/node_modules, i.e. a second copy of
//                     svelte for a worktree with its own pnpm install.
//   - svelte, vite, @sveltejs/vite-plugin-svelte -> kit's (shared by all variants)
//   - every other dependency of kit (devalue, cookie, @opentelemetry/api, ...) -> the variant
//     repo's packages/kit/node_modules (so a worktree that bumps devalue measures its devalue)
//
// Output: out/ssr-builds/<variant>/
//   server/            .svelte-kit/output/server (index.js, bench-server.js, chunks/, entries/, nodes/, *.map)
//   node_modules/      symlinks for the externals left in the server bundle (see meta.json `externals`)
//   meta.json          repo, git head, versions, externals, whether kit's runtime is bundled, remote ids
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { BASE_REPO, BUILDS, WORK, git_desc, make_app, parse_args, reexec } from './ssr-lib.mjs';

reexec({ lock: true });

const { pos, opts } = parse_args(process.argv.slice(2), ['keep-work']);
const [variant, repo_arg] = pos;
if (!variant || !repo_arg || !/^[\w.-]+$/.test(variant)) {
	console.error('usage: node tools/build-ssr.mjs <variant-name> <kit-repo-path> [--keep-work]');
	process.exit(2);
}
const repo = path.resolve(repo_arg);
const kit_pkg = path.join(repo, 'packages/kit');
if (!fs.existsSync(path.join(kit_pkg, 'package.json'))) throw new Error(`${kit_pkg}/package.json not found`);
if (!fs.existsSync(path.join(kit_pkg, 'node_modules'))) throw new Error(`${kit_pkg}/node_modules missing: run pnpm install in ${repo}`);

const base_nm = path.join(BASE_REPO, 'packages/kit/node_modules');

{
	const work = path.join(WORK, variant);
	const work_app = path.join(work, 'app');
	const t0 = Date.now();
	make_app(work_app, repo);

	const vite_bin = path.join(fs.realpathSync(path.join(base_nm, 'vite')), 'bin/vite.js');
	console.log(`[build-ssr] ${variant}: building ${work_app} with kit from ${kit_pkg}`);
	const r = spawnSync(process.execPath, [vite_bin, 'build'], { cwd: work_app, stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production' } });
	if (r.status !== 0) {
		console.error(`[build-ssr] vite build failed (${r.status})`);
		process.exit(1);
	}

	const server_src = path.join(work_app, '.svelte-kit/output/server');
	const dest = path.join(BUILDS, variant);
	fs.rmSync(dest, { recursive: true, force: true });
	fs.mkdirSync(dest, { recursive: true });
	fs.cpSync(server_src, path.join(dest, 'server'), { recursive: true });

	// what is left external in the server bundle, and is kit's runtime bundled?
	const js_files = [];
	const walk = (d) => {
		for (const e of fs.readdirSync(d, { withFileTypes: true })) {
			const p = path.join(d, e.name);
			if (e.isDirectory()) walk(p);
			else if (e.name.endsWith('.js')) js_files.push(p);
		}
	};
	walk(path.join(dest, 'server'));
	// rolldown output: static imports start a line; real dynamic imports use double quotes
	// (single-quoted `import('x')` are JSDoc types)
	const externals = new Set();
	let kit_runtime_bundled = false;
	for (const f of js_files) {
		const src = fs.readFileSync(f, 'utf8');
		for (const m of src.matchAll(/^(?:import|export)\b[^;'"]*?\bfrom\s*["']([^"'./][^"']*)["']|^import\s*["']([^"'./][^"']*)["']/gm)) externals.add(m[1] ?? m[2]);
		for (const m of src.matchAll(/\bimport\("([^"./$][^"]*)"\)/g)) externals.add(m[1]);
		if (/function internal_respond\(/.test(src)) kit_runtime_bundled = true;
	}
	const ext = [...externals].filter((x) => !x.startsWith('node:')).sort();
	// node_modules next to server/: the temp app's, symlinks kept verbatim (kit is a real copy of the
	// variant's src, everything else links to the variant's / shared deps). The bundle imports
	// @sveltejs/kit, @sveltejs/kit/internal/server, devalue, cookie, @opentelemetry/api from there.
	fs.cpSync(path.join(work_app, 'node_modules'), path.join(dest, 'node_modules'), { recursive: true, verbatimSymlinks: true });
	for (const x of ext) {
		const pkg = x.startsWith('@') ? x.split('/').slice(0, 2).join('/') : x.split('/')[0];
		if (!fs.existsSync(path.join(dest, 'node_modules', pkg))) throw new Error(`external ${x} not resolvable from ${dest}`);
	}

	// remote function ids (for the remote-query request) from the generated server instance
	const instance = fs.readFileSync(path.join(dest, 'server/bench-server.js'), 'utf8');
	const remotes = {};
	const remotes_block = /remotes:\s*\{([\s\S]*?)\n\t\}/.exec(instance)?.[1] ?? '';
	for (const m of remotes_block.matchAll(/['"]?([\w-]+)['"]?\s*:\s*__memo\(\(\)\s*=>\s*import\(['"]([^'"]+)['"]\)/g)) remotes[m[1]] = m[2];

	const ver = (p) => JSON.parse(fs.readFileSync(path.join(work_app, 'node_modules', p, 'package.json'), 'utf8')).version;
	const meta = {
		variant,
		repo,
		git: git_desc(repo),
		built_at: new Date().toISOString(),
		build_seconds: Math.round((Date.now() - t0) / 1000),
		versions: Object.fromEntries(['@sveltejs/kit', 'svelte', 'vite', '@sveltejs/vite-plugin-svelte', 'devalue', 'cookie'].map((p) => [p, ver(p)])),
		kit_runtime_bundled,
		externals: ext,
		remotes,
		server_js_files: js_files.length,
		server_js_bytes: js_files.reduce((a, f) => a + fs.statSync(f).size, 0)
	};
	fs.writeFileSync(path.join(dest, 'meta.json'), JSON.stringify(meta, null, '\t') + '\n');
	if (!opts['keep-work']) fs.rmSync(work, { recursive: true, force: true });
	console.log(`[build-ssr] ${variant}: ${dest}  (${meta.build_seconds}s, ${js_files.length} js files, kit runtime bundled: ${kit_runtime_bundled}, externals: ${ext.join(', ') || 'none'})`);
}
