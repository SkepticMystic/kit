#!/usr/bin/env node
// ssr-attr: attribute a .cpuprofile (self time) or .heapprofile (sampled allocation) of the SSR
// server to source owners, mapping bundled frames back through the build's sourcemaps.
//
//   node tools/ssr-attr.mjs FILE.cpuprofile|FILE.heapprofile [--top 20] [--owner RE]
//   node tools/ssr-attr.mjs FILE.cpuprofile --lines 'render_response' [--top 20]   (self samples by source line)
//
// Owners: kit:<file under packages/kit/src> (bundled runtime and the external @sveltejs/kit/*
// entry points alike), svelte:<file under svelte/src>, devalue, cookie, otel, app (fixture
// routes/lib/hooks), node:<internal module>, gc, program. V8 builtins and native frames (no URL:
// RegExp exec, JSON.stringify, String.prototype.replace, Map ops, ...) are charged to the nearest
// JS caller that has a URL, and named `builtin <- caller` in the function view, so "kit" includes
// the builtins kit calls.
// Library use: import { load_profile, attribute } from './ssr-attr.mjs'.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BASE_REPO } from './ssr-lib.mjs';

const { TraceMap, originalPositionFor } = await import(
	pathToFileURL(path.join(BASE_REPO, 'packages/kit/node_modules/@jridgewell/trace-mapping/dist/trace-mapping.mjs')).href
);

/** @type {Map<string, any>} */
const maps = new Map();
function trace_map(file) {
	if (maps.has(file)) return maps.get(file);
	let tm = null;
	try {
		const map_file = file + '.map';
		if (fs.existsSync(map_file)) tm = new TraceMap(fs.readFileSync(map_file, 'utf8'), pathToFileURL(map_file).href);
	} catch {}
	maps.set(file, tm);
	return tm;
}

/** @type {Map<string, { file: string, line: number, owner: string, name: string }>} */
const loc_cache = new Map();
/** resolve a call frame to { owner, file, line, name } (file: short, owner-relative path) */
export function locate(cf) {
	const key = `${cf.url}:${cf.lineNumber}:${cf.columnNumber}:${cf.functionName}`;
	let hit = loc_cache.get(key);
	if (hit) return hit;
	let source = cf.url;
	let line = cf.lineNumber + 1;
	let name = cf.functionName || '(anonymous)';
	if (cf.url.startsWith('file://')) {
		const file = fileURLToPath(cf.url);
		const tm = trace_map(file);
		if (tm && cf.lineNumber >= 0) {
			const o = originalPositionFor(tm, { line: cf.lineNumber + 1, column: Math.max(0, cf.columnNumber) });
			if (o.source) {
				source = o.source;
				line = o.line ?? line;
			}
		} else source = file;
	}
	hit = { ...classify(source), line, name };
	loc_cache.set(key, hit);
	return hit;
}

/** @param {string} source url or path */
export function classify(source) {
	let m;
	if ((m = /@sveltejs\/kit\/src\/(.*)$/.exec(source)) || (m = /\/packages\/kit\/src\/(.*)$/.exec(source))) return { owner: 'kit', file: m[1] };
	if ((m = /\/svelte\/src\/(.*)$/.exec(source))) return { owner: 'svelte', file: m[1] };
	if ((m = /\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?((?:@[^/]+\/)?[^/]+)\/(.*)$/.exec(source))) {
		const pkg = m[1];
		const owner = pkg === 'devalue' ? 'devalue' : pkg === 'cookie' ? 'cookie' : pkg.startsWith('@opentelemetry/') ? 'otel' : pkg;
		return { owner, file: m[2] };
	}
	if ((m = /\.svelte-kit\/generated\/(.*)$/.exec(source))) return { owner: 'kit', file: `generated/${m[1]}` };
	// unmapped code in the server output = what kit generated into it (manifest object, matchers thunk, server instance)
	if ((m = /\/ssr-builds\/[^/]+\/server\/(.*)$/.exec(source)) && !source.includes('/node_modules/')) {
		if (/^entries\/(pages|endpoints)\//.test(m[1])) return { owner: 'app', file: `compiled:${m[1]}` };
		if (/^chunks\//.test(m[1])) return { owner: 'other', file: `unmapped:${m[1]}` };
		return { owner: 'kit', file: `generated:${m[1]}` };
	}
	if ((m = /(?:^|\/)(src\/(?:routes|lib|hooks|params)[^]*)$/.exec(source))) return { owner: 'app', file: m[1] };
	if (source.startsWith('node:')) return { owner: 'node', file: source.slice(5) };
	if (/\/kit-bench\/tools\//.test(source)) return { owner: 'harness', file: path.basename(source) };
	if (source.startsWith('file://') || source.startsWith('/')) return { owner: 'other', file: source.replace(/^.*\/(?=[^/]+\/[^/]+$)/, '') };
	return { owner: 'other', file: source };
}

export function load_profile(file) {
	const p = JSON.parse(fs.readFileSync(file, 'utf8'));
	return { kind: p.head ? 'heap' : 'cpu', profile: p };
}

/**
 * Self and inclusive weight by owner, kit file and function.
 * cpu: weight = sample count (idle excluded); heap: weight = sampled bytes.
 * via_kit: weight of non-kit code (node, devalue, svelte, ...) charged to the nearest kit frame
 * below it on the stack: `<kit key> => <owner>`, or `(no kit frame) => <owner>` (top-level code,
 * async continuations resumed from the microtask queue).
 * Inclusive weights only see synchronous stacks: code after an `await` resumes without its caller.
 * @returns {{ total: number, owners: Map<string, number>, kit_files: Map<string, number>, self: Map<string, number>, incl: Map<string, number>, via_kit: Map<string, number> }}
 */
export function attribute({ kind, profile }) {
	/** @type {Map<number, any>} */
	const nodes = new Map();
	/** @type {Map<number, number>} */
	const parent = new Map();
	if (kind === 'cpu') {
		for (const n of profile.nodes) nodes.set(n.id, n);
		for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
	} else {
		const walk = (n, p) => {
			nodes.set(n.id, n);
			if (p !== undefined) parent.set(n.id, p);
			for (const c of n.children) walk(c, n.id);
		};
		walk(profile.head, undefined);
	}
	/** per node: the frame that owns its self weight (nearest ancestor-or-self with a URL) + the label */
	const owner_frame = new Map();
	const resolve = (id) => {
		if (owner_frame.has(id)) return owner_frame.get(id);
		const n = nodes.get(id);
		const cf = n.callFrame;
		let r;
		if (cf.functionName === '(garbage collector)') r = { owner: 'gc', file: '', key: '(garbage collector)', loc: null };
		else if (cf.functionName === '(program)') r = { owner: 'program', file: '', key: '(program)', loc: null };
		else if (cf.functionName === '(idle)') r = { owner: 'idle', file: '', key: '(idle)', loc: null };
		else if (cf.functionName === '(root)') r = { owner: 'root', file: '', key: '(root)', loc: null };
		else if (cf.url) {
			const loc = locate(cf);
			r = { owner: loc.owner, file: loc.file, key: `${loc.owner}:${loc.file}:${loc.line} ${loc.name}`, loc };
		} else {
			const p = parent.get(id);
			const up = p !== undefined ? resolve(p) : null;
			if (up && up.loc) r = { owner: up.owner, file: up.file, key: `[${cf.functionName || 'native'}] <- ${up.key}`, loc: up.loc };
			else r = { owner: 'native', file: '', key: `[${cf.functionName || 'native'}]`, loc: null };
		}
		owner_frame.set(id, r);
		return r;
	};
	/** weights per node id */
	const weight = new Map();
	if (kind === 'cpu') {
		for (const s of profile.samples) weight.set(s, (weight.get(s) ?? 0) + 1);
	} else {
		for (const [id, n] of nodes) if (n.selfSize) weight.set(id, n.selfSize);
	}
	const owners = new Map(), kit_files = new Map(), self = new Map(), incl = new Map(), via_kit = new Map();
	/** nearest ancestor-or-self kit frame key (not a builtin), memoized */
	const kit_frame = new Map();
	const kit_of = (id) => {
		if (kit_frame.has(id)) return kit_frame.get(id);
		const r = resolve(id);
		let k;
		if (r.owner === 'kit' && r.loc && !r.key.startsWith('[')) k = r.key;
		else {
			const p = parent.get(id);
			k = p !== undefined ? kit_of(p) : null;
		}
		kit_frame.set(id, k);
		return k;
	};
	let total = 0;
	const add = (m, k, w) => m.set(k, (m.get(k) ?? 0) + w);
	/** function keys on a node's stack, memoized (for inclusive weight) */
	const stack_keys = new Map();
	const keys_of = (id) => {
		if (stack_keys.has(id)) return stack_keys.get(id);
		const r = resolve(id);
		const p = parent.get(id);
		const up = p !== undefined ? keys_of(p) : new Set();
		const set = r.loc && !r.key.startsWith('[') ? new Set(up).add(r.key) : up;
		stack_keys.set(id, set);
		return set;
	};
	for (const [id, w] of weight) {
		const r = resolve(id);
		if (r.owner === 'idle' || r.owner === 'root') continue;
		total += w;
		add(owners, r.owner, w);
		if (r.owner === 'kit') add(kit_files, r.file, w);
		add(self, r.key, w);
		for (const k of keys_of(id)) add(incl, k, w);
		if (r.owner !== 'kit' && r.owner !== 'gc' && r.owner !== 'program') add(via_kit, `${kit_of(id) ?? '(no kit frame)'} => ${r.owner}`, w);
	}
	return { total, owners, kit_files, self, incl, via_kit };
}

/**
 * Line-level self samples of the functions whose key matches `re` (CPU profiles carry per-node
 * `positionTicks`), mapped to their original source lines.
 * @returns {{ total: number, fn_total: number, lines: { key: string, src: string, line: number, ticks: number, text: string }[] }}
 */
export function line_ticks(profile, re) {
	const out = new Map();
	let fn_total = 0;
	const skip = new Set(profile.nodes.filter((n) => n.callFrame.functionName === '(idle)' || n.callFrame.functionName === '(root)').map((n) => n.id));
	const total = profile.samples.filter((id) => !skip.has(id)).length;
	for (const n of profile.nodes) {
		const cf = n.callFrame;
		if (!cf.url || !n.positionTicks) continue;
		const loc = locate(cf);
		const key = `${loc.owner}:${loc.file}:${loc.line} ${loc.name}`;
		if (!re.test(key)) continue;
		const file = cf.url.startsWith('file://') ? fileURLToPath(cf.url) : null;
		const tm = file ? trace_map(file) : null;
		for (const { line, ticks } of n.positionTicks) {
			fn_total += ticks;
			let src = file ?? cf.url, l = line;
			if (tm) {
				let o = originalPositionFor(tm, { line, column: 0, bias: 1 });
				if (!o.source) o = originalPositionFor(tm, { line, column: 0, bias: -1 });
				if (o.source) (src = o.source), (l = o.line);
			}
			const k = `${src}:${l}`;
			const e = out.get(k) ?? { key, src, line: l, ticks: 0, text: '', build: file?.replace(/\/server\/.*$/, '') ?? null };
			e.ticks += ticks;
			out.set(k, e);
		}
	}
	const lines = [...out.values()].sort((a, b) => b.ticks - a.ticks);
	for (const e of lines) {
		// sourcemap sources are relative to the (deleted) temp build dir: re-root node_modules paths
		// on the build's own node_modules copy
		let f = e.src.startsWith('file://') ? fileURLToPath(e.src) : e.src;
		const nm = f.lastIndexOf('/node_modules/');
		if (!fs.existsSync(f) && nm >= 0 && e.build) f = path.join(e.build, f.slice(nm + 1));
		try {
			e.text = fs.readFileSync(f, 'utf8').split('\n')[e.line - 1]?.trim() ?? '';
		} catch {}
	}
	return { total, fn_total, lines };
}

const sorted = (m) => [...m].sort((a, b) => b[1] - a[1]);

/** plain-text summary */
export function summarize(attr, { top = 20, unit = 'samples', owner_re = null } = {}) {
	const lines = [];
	const pc = (w) => `${((w / attr.total) * 100).toFixed(1).padStart(5)}%`;
	lines.push(`owners (self, builtins charged to their JS caller): ${sorted(attr.owners).map(([k, w]) => `${k} ${pc(w).trim()}`).join(', ')}`);
	lines.push(`kit files (self): ${sorted(attr.kit_files).slice(0, 12).map(([k, w]) => `${k} ${pc(w).trim()}`).join(', ')}`);
	lines.push(`top functions by self ${unit}:`);
	for (const [k, w] of sorted(attr.self).filter(([k]) => !owner_re || owner_re.test(k)).slice(0, top)) lines.push(`  ${pc(w)}  ${k}`);
	lines.push(`top kit functions by inclusive ${unit}:`);
	for (const [k, w] of sorted(attr.incl).filter(([k]) => k.startsWith('kit:')).slice(0, top)) lines.push(`  ${pc(w)}  ${k}`);
	return lines.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const args = process.argv.slice(2);
	const file = args.find((a) => !a.startsWith('--'));
	const top = Number(args.includes('--top') ? args[args.indexOf('--top') + 1] : 20);
	const owner_re = args.includes('--owner') ? new RegExp(args[args.indexOf('--owner') + 1]) : null;
	const p = load_profile(file);
	if (args.includes('--lines')) {
		// node tools/ssr-attr.mjs X.cpuprofile --lines 'render_response'   (regex over "owner:file:line name")
		const re = new RegExp(args[args.indexOf('--lines') + 1]);
		const r = line_ticks(p.profile, re);
		console.log(`self samples of functions matching ${re}: ${r.fn_total} of ${r.total} (${((r.fn_total / r.total) * 100).toFixed(1)}%), by original source line:`);
		for (const e of r.lines.slice(0, top)) console.log(`${((e.ticks / r.total) * 100).toFixed(2).padStart(6)}%  ${String(e.ticks).padStart(5)}  ${e.src.replace(/^.*\/(packages\/kit\/src|node_modules)\//, '')}:${e.line}  ${e.text.slice(0, 110)}`);
	} else console.log(summarize(attribute(p), { top, unit: p.kind === 'cpu' ? 'samples' : 'bytes', owner_re }));
}
