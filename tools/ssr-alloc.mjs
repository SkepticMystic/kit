#!/usr/bin/env node
// ssr-alloc: one variant, per request type: V8 bytes allocated per request (deterministic), mutator
// ms per request (unpaired, informational), and with --prof a CPU profile + an allocation-sampling
// profile of the steady-state loop of each type, attributed to kit / svelte / devalue / app / node.
//
//   node tools/ssr-alloc.mjs <variant> [--filter RE] [--warmup 200] [--alloc-mb 16] [--alloc-windows 5]
//                            [--timed 100] [--prof] [--prof-ms 2000] [--interval 50] [--top 15]
//                            [--md FILE] [--json FILE]
//
// --prof     per type: Profiler (sampling every --interval µs) over a --prof-ms loop of that type,
//            then HeapProfiler.startSampling (every 1 KB, incl. objects freed by minor/major GC) over
//            enough requests for >= 64 MB. Profiles go to out/ssr-prof/<variant>/<type>.{cpuprofile,
//            heapprofile}; summaries are printed (and written as markdown with --md).
//            Profiles are attribution only (% of samples), never absolute times.
// Output JSON (default out/ssr-alloc/<variant>.json) holds everything, incl. per-function shares.
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { performance } from 'node:perf_hooks';
import { suite } from './ssr-requests.mjs';
import { BUILDS, HERE, alloc_windows, gc_tracker, median, min, parse_args, reexec } from './ssr-lib.mjs';
import { attribute, summarize } from './ssr-attr.mjs';

const { pos, opts } = parse_args(process.argv.slice(2), ['prof', 'help']);
reexec({ single_threaded: true, lock: true, node_flags: ['--no-incremental-marking'] });
const [variant] = pos;
if (!variant || opts.help) {
	console.error('usage: node tools/ssr-alloc.mjs <variant> [--filter RE] [--warmup 200] [--alloc-mb 16] [--alloc-windows 5] [--timed 100] [--prof] [--prof-ms 2000] [--interval 50] [--top 15] [--md FILE] [--json FILE]');
	process.exit(2);
}
const cfg = {
	warmup: Number(opts.warmup ?? 200),
	alloc_mb: Number(opts['alloc-mb'] ?? 16),
	alloc_windows: Number(opts['alloc-windows'] ?? 5),
	timed: Number(opts.timed ?? 100),
	prof: !!opts.prof,
	prof_ms: Number(opts['prof-ms'] ?? 2000),
	interval: Number(opts.interval ?? 50),
	top: Number(opts.top ?? 15)
};
const dir = path.join(BUILDS, variant);
const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
const { server } = await import(path.join(dir, 'server/bench-server.js'));
await server.init({ env: {} });
const defs = suite(meta).filter((d) => !opts.filter || new RegExp(/** @type {string} */ (opts.filter)).test(d.name));
const ropts = { getClientAddress: () => '127.0.0.1' };
const allocated = () => v8.getHeapStatistics().total_allocated_bytes;
const gc = await gc_tracker();
let sink = 0;
const run = async (req) => {
	const res = await server.respond(req, ropts);
	sink += (await res.arrayBuffer()).byteLength;
};

console.log(`ssr-alloc ${variant}: ${meta.repo} @ ${meta.git.head}, ${defs.length} request types, node ${process.version}`);
for (let i = 0; i < cfg.warmup; i++) for (const d of defs) await run(d.make());

const results = [];
for (const d of defs) {
	// alloc: median of back-to-back windows of >= alloc_mb, major-GC windows set aside (ssr-lib)
	let reqs = Array.from({ length: 20 }, () => d.make());
	const a0 = allocated();
	for (const r of reqs) await run(r);
	const est = Math.max(1, (allocated() - a0) / 20);
	const aw = await alloc_windows({
		est,
		gc,
		target_mb: cfg.alloc_mb,
		windows: cfg.alloc_windows,
		make_batch: (n) => Array.from({ length: n }, () => d.make()),
		run_batch: async (batch) => {
			for (const r of batch) await run(r);
		}
	});
	// timed (unpaired): mutator ms = window minus gc pauses starting in it
	reqs = Array.from({ length: cfg.timed }, () => d.make());
	const win = [];
	gc.reset();
	for (const r of reqs) {
		const t0 = performance.now();
		await run(r);
		win.push([t0, performance.now()]);
	}
	await gc.flush();
	const gcw = win.map(() => 0);
	for (const { start: st, dur } of gc.log) {
		const i = win.findIndex(([a, b]) => st >= a && st < b);
		if (i >= 0) gcw[i] += dur;
	}
	const mut = win.map(([a, b], i) => b - a - gcw[i]);
	const row = {
		type: d.name,
		what: d.what,
		alloc_bytes: aw.median,
		alloc_spread: aw.spread,
		alloc_n: aw.n,
		alloc_windows: aw.windows,
		mut_min_ms: min(mut),
		mut_med_ms: median(mut),
		gc_ms_per_req: gcw.reduce((a, b) => a + b, 0) / gcw.length
	};
	results.push(row);
	console.log(
		`${d.name.padEnd(13)} alloc ${(aw.median / 1024).toFixed(1).padStart(8)} KB/req (range ${(row.alloc_spread * 100).toFixed(2)}%, ${cfg.alloc_windows}x${aw.n}${aw.excluded ? `, ${aw.excluded} set aside` : ''})  mutator min ${row.mut_min_ms.toFixed(3)} med ${row.mut_med_ms.toFixed(3)} ms  gc ${row.gc_ms_per_req.toFixed(3)} ms/req`
	);
}

if (cfg.prof) {
	const inspector = await import('node:inspector/promises');
	const session = new inspector.Session();
	session.connect();
	await session.post('Profiler.enable');
	await session.post('HeapProfiler.enable');
	await session.post('Profiler.setSamplingInterval', { interval: cfg.interval });
	const pdir = path.join(HERE, 'out/ssr-prof', variant);
	fs.mkdirSync(pdir, { recursive: true });
	for (const row of results) {
		const d = defs.find((x) => x.name === row.type);
		// CPU: ~prof_ms worth of this type (count from its median), requests built before profiling
		const n = Math.min(20000, Math.max(50, Math.ceil(cfg.prof_ms / Math.max(0.01, row.mut_med_ms))));
		const preq = Array.from({ length: n }, () => d.make());
		await session.post('Profiler.start');
		for (const r of preq) await run(r);
		const { profile } = await session.post('Profiler.stop');
		const cpu_file = path.join(pdir, `${row.type}.cpuprofile`);
		fs.writeFileSync(cpu_file, JSON.stringify(profile));
		// heap sampling: >= 64 MB of allocation
		const hn = Math.min(4000, Math.max(30, Math.ceil((64 * 1048576) / row.alloc_bytes)));
		const hreqs = Array.from({ length: hn }, () => d.make());
		await session.post('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
		for (const r of hreqs) await run(r);
		const { profile: hprof } = await session.post('HeapProfiler.stopSampling');
		const heap_file = path.join(pdir, `${row.type}.heapprofile`);
		fs.writeFileSync(heap_file, JSON.stringify(hprof));

		const ca = attribute({ kind: 'cpu', profile });
		const ha = attribute({ kind: 'heap', profile: hprof });
		const share = (m, total) => Object.fromEntries([...m].sort((a, b) => b[1] - a[1]).map(([k, w]) => [k, +(w / total).toFixed(5)]));
		row.prof = {
			cpu_requests: n,
			cpu_samples: ca.total,
			cpu_owners: share(ca.owners, ca.total),
			cpu_kit_files: share(ca.kit_files, ca.total),
			cpu_self: Object.fromEntries(Object.entries(share(ca.self, ca.total)).slice(0, 60)),
			cpu_incl_kit: Object.fromEntries(Object.entries(share(ca.incl, ca.total)).filter(([k]) => k.startsWith('kit:')).slice(0, 40)),
			heap_requests: hn,
			heap_owners: share(ha.owners, ha.total),
			heap_kit_files: share(ha.kit_files, ha.total),
			heap_self: Object.fromEntries(Object.entries(share(ha.self, ha.total)).slice(0, 60)),
			heap_incl_kit: Object.fromEntries(Object.entries(share(ha.incl, ha.total)).filter(([k]) => k.startsWith('kit:')).slice(0, 40)),
			cpu_via_kit: Object.fromEntries(Object.entries(share(ca.via_kit, ca.total)).slice(0, 40)),
			heap_via_kit: Object.fromEntries(Object.entries(share(ha.via_kit, ha.total)).slice(0, 40))
		};
		console.log(`\n=== ${row.type}: ${row.what}\n--- CPU (${ca.total} samples @${cfg.interval}µs over ${n} requests; ${path.relative(HERE, cpu_file)})`);
		console.log(summarize(ca, { top: cfg.top, unit: 'samples' }));
		console.log(`--- allocation (sampled, ${hn} requests; ${path.relative(HERE, heap_file)})`);
		console.log(summarize(ha, { top: cfg.top, unit: 'bytes' }));
	}
	session.disconnect();
}

const out = /** @type {string} */ (opts.json ?? path.join(HERE, 'out/ssr-alloc', `${variant}${opts.filter ? '-filtered' : ''}.json`));
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ variant, cfg, node: process.version, meta, results }, null, '\t') + '\n');
console.log(`\nwrote ${path.relative(process.cwd(), out)}`);
if (opts.md) {
	const { write_md } = await import('./ssr-alloc-md.mjs');
	write_md(/** @type {string} */ (opts.md), { variant, cfg, meta, results });
	console.log(`wrote ${opts.md}`);
}
if (sink < 0) console.log(sink);
