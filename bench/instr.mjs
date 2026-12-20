// Preload (node --import instr.mjs). BENCH_MODE=count|alloc, BENCH_OUT=<jsonl file>.
// count: wraps node:fs sync fns and String#split/slice/startsWith, Set#add, Array#find (counters in globalThis.__bench.C)
// alloc: no wrappers on globals (so alloc numbers are not inflated); only the per-function accumulators below.
// Source patches (module load hook; branches under test are NOT modified on disk) add accumulators around
// list_features / find_server_assets / crawl and parse counters.
import { registerHooks, syncBuiltinESMExports } from 'node:module';
import v8 from 'node:v8';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { threadId } from 'node:worker_threads';

const MODE = process.env.BENCH_MODE ?? 'alloc';
const OUT = process.env.BENCH_OUT;
const append = fs.appendFileSync.bind(fs);
const alloc = () => v8.getHeapStatistics().total_allocated_bytes;
const C = Object.create(null);
const ACC = Object.create(null);
const flags = { ts_loaded: false, patched: [] };
const bump = (k) => (C[k] = (C[k] ?? 0) + 1);
const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex');

function snapC() { return { ...C }; }
function diffC(a, b) { const d = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const v = (b[k] ?? 0) - (a[k] ?? 0); if (v) d[k] = v; } return d; }

const bench = (globalThis.__bench = {
	C, alloc, flags, bump, sha1,
	/** accumulate alloc/cpu/counters over calls of fn; `res` maps result -> string to hash (kept as a list of hashes) */
	acc(name, fn, res) {
		const a = (ACC[name] ??= { calls: 0, alloc: 0, cpu_us: 0, C: {}, hashes: [] });
		const c0 = process.cpuUsage(); const k0 = MODE === 'count' ? snapC() : null; const m0 = alloc();
		const r = fn();
		const m1 = alloc(); const c1 = process.cpuUsage(c0); const k1 = MODE === 'count' ? snapC() : null;
		a.calls++; a.alloc += m1 - m0; a.cpu_us += c1.user + c1.system;
		if (k0) for (const [k, v] of Object.entries(diffC(k0, k1))) a.C[k] = (a.C[k] ?? 0) + v;
		if (res) a.hashes.push(sha1(res(r)));
		return r;
	},
	/** one named window: runs fn (sync or async), appends a JSON line */
	async win(name, fn, extra) {
		const k0 = MODE === 'count' ? snapC() : null; const c0 = process.cpuUsage(); const m0 = alloc();
		const r = await fn();
		const m1 = alloc(); const c1 = process.cpuUsage(c0); const k1 = MODE === 'count' ? snapC() : null;
		const rec = { kind: 'win', name, thread: threadId, alloc: m1 - m0, cpu_us: c1.user + c1.system, C: k0 ? diffC(k0, k1) : undefined, ...extra };
		if (OUT) append(OUT, JSON.stringify(rec) + '\n');
		return r;
	},
	rec(obj) { if (OUT) append(OUT, JSON.stringify({ thread: threadId, ...obj }) + '\n'); }
});

// calibrate the accumulator overhead (bytes per empty acc call) so it can be subtracted
{
	const n = 2000; const m0 = alloc(); for (let i = 0; i < n; i++) bench.acc('__calib', () => 0); const m1 = alloc();
	flags.acc_overhead = Math.round((m1 - m0) / n); delete ACC.__calib;
}

if (MODE === 'count') {
	const names = ['readdirSync', 'statSync', 'lstatSync', 'existsSync', 'readFileSync', 'writeFileSync', 'mkdirSync', 'rmdirSync', 'unlinkSync', 'openSync', 'readSync', 'closeSync', 'realpathSync', 'accessSync', 'copyFileSync', 'rmSync', 'opendirSync', 'readlinkSync', 'renameSync', 'cpSync'];
	for (const n of names) {
		const o = fs[n]; if (!o) continue;
		const k = 'fs.' + n;
		const w = function (...a) { C[k] = (C[k] ?? 0) + 1; return o.apply(this, a); };
		Object.assign(w, o); fs[n] = w;
	}
	syncBuiltinESMExports();
	for (const [k, o] of [['split', String.prototype.split], ['slice', String.prototype.slice], ['startsWith', String.prototype.startsWith]]) {
		const key = 'str.' + k;
		String.prototype[k] = function (...a) { C[key] = (C[key] ?? 0) + 1; return o.apply(this, a); };
	}
	const sa = Set.prototype.add; Set.prototype.add = function (v) { C['Set.add'] = (C['Set.add'] ?? 0) + 1; return sa.call(this, v); };
	const af = Array.prototype.find; Array.prototype.find = function (...a) { C['Array.find'] = (C['Array.find'] ?? 0) + 1; return af.apply(this, a); };
}

const PATCHES = [
	{
		suffix: 'exports/vite/static_analysis/index.js', name: 'oxc_parse_counter',
		fn: (s) => s.replace("import { parseSync } from 'vite';", "import { parseSync as __ps } from 'vite';\nconst parseSync = (...a) => { globalThis.__bench.bump('oxc_parse'); return __ps(...a); };")
	},
	{
		suffix: 'core/sync/write_types/index.js', name: 'ts_parse_counter',
		fn: (s) => s.replaceAll('ts.createSourceFile(', '(globalThis.__bench.bump("ts_parse"), ts).createSourceFile(')
	},
	{
		suffix: 'core/postbuild/analyse.js', name: 'list_features_acc',
		fn: (s) => s.replace('function list_features(', 'function __list_features(') +
			"\nexport const __bench_list_features = __list_features;\nfunction list_features(route, manifest_data, server_manifest, tracked_features) { if (process.env.BENCH_CAPTURE) { const c = (globalThis.__cap ??= {}); (c.lf ??= { ids: [] }).ids.push(route.id); c.lf.manifest_data = manifest_data; c.lf.server_manifest = server_manifest; c.lf.tracked = tracked_features; } globalThis.__bench.flags.tracked_chunks = Object.keys(tracked_features).length; return globalThis.__bench.acc('list_features', () => __list_features(route, manifest_data, server_manifest, tracked_features), (r) => JSON.stringify(r)); }\n"
	},
	{
		suffix: 'core/generate_manifest/find_server_assets.js', name: 'find_server_assets_acc',
		fn: (s) => s.replace('export function find_server_assets(', 'function __fsa(') +
			"\nexport const __bench_fsa = __fsa;\nexport function find_server_assets(...a) { if (process.env.BENCH_CAPTURE) { const c = (globalThis.__cap ??= {}); (c.fsa ??= []).push(a); } return globalThis.__bench.acc('find_server_assets', () => __fsa(...a), (r) => JSON.stringify([...r])); }\n"
	},
	{
		suffix: 'core/postbuild/crawl.js', name: 'crawl_acc',
		fn: (s) => s.replace('export function crawl(', 'function __crawl(') +
			"\nexport const __bench_crawl = __crawl;\nexport function crawl(html, base) { return globalThis.__bench.acc('crawl', () => __crawl(html, base), (r) => JSON.stringify([r.ids, r.hrefs, r.invalid])); }\n"
	}
];
if (MODE === 'count') {
	PATCHES.push({
		suffix: 'exports/vite/build/utils.js', name: 'find_deps_counters',
		fn: (s) => s.replace('export function find_deps(', 'export function find_deps(...__a) { globalThis.__bench.bump("find_deps"); return __find_deps(...__a); }\nfunction __find_deps(')
			.replace('export function resolve_symlinks(', 'export function resolve_symlinks(...__a) { globalThis.__bench.bump("resolve_symlinks"); return __rs(...__a); }\nfunction __rs(')
	});
}

registerHooks({
	load(url, context, nextLoad) {
		const r = nextLoad(url, context);
		if (/\/typescript\/lib\/typescript\.js$/.test(url)) flags.ts_loaded = true;
		if (!url.startsWith('file:') || r.source == null) return r;
		for (const p of PATCHES) {
			if (url.endsWith(p.suffix) && !url.includes('/node_modules/vite/')) {
				const src = Buffer.from(r.source).toString('utf8');
				const out = p.fn(src);
				flags.patched.push(p.name + (out === src ? ':NOOP' : ''));
				return { ...r, source: out, format: 'module' };
			}
		}
		return r;
	}
});

process.on('exit', () => {
	if (process.env.BENCH_CAPTURE && globalThis.__cap) { try { fs.writeFileSync(process.env.BENCH_CAPTURE + '.' + threadId, v8.serialize(globalThis.__cap)); } catch (e) { console.error('capture failed', e.message); } }
	if (!OUT) return;
	const cpu = process.cpuUsage();
	append(OUT, JSON.stringify({ kind: 'total', thread: threadId, mode: MODE, alloc: alloc(), cpu_us: cpu.user + cpu.system, acc: ACC, C, flags }) + '\n');
});
