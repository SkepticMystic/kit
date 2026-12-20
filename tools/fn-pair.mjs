#!/usr/bin/env node
// fn-pair: paired function-level A/B. Two module files (e.g. a kit source file in the base repo and
// the same file in a worktree), one export, a workload module that supplies the call arguments.
// Each side runs in its own worker (own isolate), the two take turns batch by batch (ABBA, Atomics
// hand-over), on one pinned core, `node --single-threaded --no-incremental-marking`; the pair of
// workers is recreated --gens times (creation order swapped), as in ssr-pair.
//
//   node tools/fn-pair.mjs <A.js> <B.js> <export> <workload.mjs> [--gens 4] [--rounds 5] [--iters 20]
//                          [--batch-ms 2] [--warmup-ms 1000] [--alloc-mb 16] [--alloc-windows 5]
//                          [--cpu auto|N|none] [--aa]
//   --aa   A/A control: B := A (each worker still imports its own copy, in its own isolate)
//
// Workload module (see examples/find-route.workload.mjs):
//   export const globals = { __SVELTEKIT_DEV__: false }   // optional; set on globalThis before import
//   export function setup(mod, exp) { return fn }          // optional; default mod[exp]. Build fixtures
//                                                          // here with the module's own helpers
//   export function cases(ctx) { return [[...args], ...] } // argument lists; one "op" calls fn once per case
//   export const fresh = false                             // true: cases() rebuilt before every op
//                                                          // (fn mutates its args); rebuild is untimed
//
// Measures: per op (all cases once) — mutator µs (batch wall minus GC pauses starting in it, divided
// by ops per batch; the same ops-per-batch for A and B), min and median over batches, B/A of each,
// and the median of per-pair ratios; allocated bytes per op = median of back-to-back windows of >=
// --alloc-mb MB (windows holding a major GC set aside). Return values: every case's result is serialised (key order kept; Map, Set,
// Date, RegExp, BigInt, undefined, NaN, -0, typed arrays, cycles) and A and B must be equal.
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { alloc_windows, gc_tracker, median, min, parse_args, pct, reexec } from './ssr-lib.mjs';

if (isMainThread) {
	const { pos, opts } = parse_args(process.argv.slice(2), ['aa', 'help']);
	reexec({ single_threaded: true, lock: true, node_flags: ['--no-incremental-marking'], cpu: /** @type {string} */ (opts.cpu ?? 'auto') });
	let [fa, fb, exp, wl] = pos;
	if (opts.aa && pos.length === 3) [fa, exp, wl] = pos;
	if (opts.aa) fb = fa;
	if (!fa || !fb || !exp || !wl || opts.help) {
		console.error('usage: node tools/fn-pair.mjs <A.js> <B.js> <export> <workload.mjs> [--gens 4] [--rounds 5] [--iters 20] [--batch-ms 2] [--warmup-ms 1000] [--alloc-mb 16] [--alloc-windows 5] [--cpu auto|N|none]\n       node tools/fn-pair.mjs <A.js> <export> <workload.mjs> --aa');
		process.exit(2);
	}
	const cfg = {
		gens: Number(opts.gens ?? 4),
		rounds: Number(opts.rounds ?? 5),
		iters: Number(opts.iters ?? 20),
		batch_ms: Number(opts['batch-ms'] ?? 2),
		warmup_ms: Number(opts['warmup-ms'] ?? 1000),
		alloc_mb: Number(opts['alloc-mb'] ?? 16),
		alloc_windows: Number(opts['alloc-windows'] ?? 5)
	};
	const files = { A: path.resolve(fa), B: path.resolve(fb) };
	const wl_file = path.resolve(wl);
	console.log(`fn-pair ${exp}: A=${files.A}\n${' '.repeat(10 + exp.length)}B=${files.B}${opts.aa ? ' (A/A)' : ''}\n  workload ${wl_file}; cpu ${process.env.KIT_BENCH_CPU ?? 'unpinned'}, node ${process.version}`);
	const spawn = async (order) => {
		const W = {};
		for (const side of order) {
			const S = new Int32Array(new SharedArrayBuffer(8));
			const w = new Worker(new URL(import.meta.url), { workerData: { file: files[side], exp, wl_file, S, cfg } });
			w.on('error', (e) => {
				console.error(`worker ${side} failed:`, e);
				process.exit(1);
			});
			const info = await new Promise((r) => w.once('message', r));
			W[side] = { S, info, call: (msg) => new Promise((res) => (w.once('message', res), w.postMessage(msg))), w };
		}
		return W;
	};
	const T = { A: [], B: [] };
	const AW = { A: [], B: [] };
	const gen_ratios = [];
	let per_batch = 0, ncases = 0, ha = '', hb = '';
	let round = 0;
	for (let gen = 0; gen < cfg.gens; gen++) {
		// fresh isolates every generation, creation order swapped (see ssr-pair: per-isolate JIT variance)
		const order = gen % 2 ? ['B', 'A'] : ['A', 'B'];
		const W = await spawn(order);
		if (gen === 0) {
			({ ncases, hash: ha } = W.A.info);
			hb = W.B.info.hash;
			console.log(`  ${ncases} cases per op${W.A.info.async ? ' (async: awaited)' : ''}; return values ${ha === hb ? 'IDENTICAL' : `DIFFER (A ${ha}, B ${hb})`}`);
			if (ha !== hb) {
				const d = W.A.info.first.findIndex((x, i) => x !== W.B.info.first[i]);
				if (d >= 0) console.log(`  first differing case #${d}:\n    A: ${W.A.info.first[d].slice(0, 300)}\n    B: ${W.B.info.first[d].slice(0, 300)}`);
			}
		}
		for (const side of order) await W[side].call({ cmd: 'warmup' });
		if (gen === 0) {
			({ per_batch } = await W.A.call({ cmd: 'calibrate' }));
			console.log(`  ${per_batch} ops per timed batch (~${cfg.batch_ms} ms, calibrated on A), ${cfg.gens} generations x ${cfg.rounds} rounds x ${cfg.iters} pairs`);
		}
		const step = (side) => {
			const S = W[side].S;
			const target = Atomics.add(S, 0, 1) + 1;
			Atomics.notify(S, 0);
			let d;
			while ((d = Atomics.load(S, 1)) < target) Atomics.wait(S, 1, d);
		};
		const g = { A: [], B: [] };
		for (let r = 0; r < cfg.rounds; r++, round++) {
			const pending = ['A', 'B'].map((s) => W[s].call({ cmd: 'round', per_batch }));
			for (let k = 0; k < cfg.iters; k++) for (const s of (k + round) % 2 ? ['B', 'A'] : ['A', 'B']) step(s);
			const [ra, rb] = await Promise.all(pending);
			g.A.push(...ra.per_op);
			g.B.push(...rb.per_op);
		}
		T.A.push(...g.A);
		T.B.push(...g.B);
		const alloc = {};
		for (const side of order) alloc[side] = await W[side].call({ cmd: 'alloc' });
		for (const side of ['A', 'B']) AW[side].push(...alloc[side].windows.map((w) => ({ ...w, n: alloc[side].n })));
		for (const s of order) await W[s].w.terminate();
		const ratio = median(g.B) / median(g.A);
		gen_ratios.push(ratio);
		console.log(`gen ${gen + 1} (created ${order.join(', ')}): median µs/op A ${(median(g.A) * 1000).toFixed(3)}  B ${(median(g.B) * 1000).toFixed(3)}  => ${pct(ratio)};  alloc bytes/op A ${alloc.A.median.toFixed(0)} B ${alloc.B.median.toFixed(0)} => ${pct(alloc.B.median / alloc.A.median)}`);
	}
	const pairs = T.A.map((a, i) => T.B[i] / a).sort((x, y) => x - y);
	const q = (p) => pairs[Math.round(p * (pairs.length - 1))];
	const clean = (s) => {
		const c = AW[s].filter((w) => !w.major);
		return (c.length >= AW[s].length / 2 ? c : AW[s]).map((w) => w.per);
	};
	const am = (s) => median(clean(s));
	const range = (s) => (Math.max(...clean(s)) - Math.min(...clean(s))) / am(s);
	const excluded = AW.A.filter((w) => w.major).length + AW.B.filter((w) => w.major).length;
	const us = (ms) => (ms * 1000).toFixed(3);
	console.log(`\n== B vs A, per op (${ncases} calls):`);
	console.log(`   alloc   A ${am('A').toFixed(0)} B ${am('B').toFixed(0)} bytes/op  => ${pct(am('B') / am('A'))}   (median of ${AW.A.length} windows of >= ${cfg.alloc_mb} MB per side, range A ${(range('A') * 100).toFixed(2)}%, B ${(range('B') * 100).toFixed(2)}%${excluded ? `, ${excluded} set aside (major GC)` : ''}; ${(am('A') / ncases).toFixed(1)} -> ${(am('B') / ncases).toFixed(1)} bytes/call)`);
	console.log(`   min     A ${us(min(T.A))} B ${us(min(T.B))} µs/op  => ${pct(min(T.B) / min(T.A))}`);
	console.log(`   median  A ${us(median(T.A))} B ${us(median(T.B))} µs/op  => ${pct(median(T.B) / median(T.A))}   (per generation ${pct(Math.min(...gen_ratios))}..${pct(Math.max(...gen_ratios))})`);
	console.log(`   paired median ${pct(q(0.5))}  IQR [${pct(q(0.25))}, ${pct(q(0.75))}]   (${pairs.length} pairs)`);
	console.log(`   return values: ${ha === hb ? 'identical' : 'DIFFERENT'}`);
} else {
	const { file, exp, wl_file, S, cfg } = workerData;
	const wl = await import(pathToFileURL(wl_file).href);
	for (const [k, v] of Object.entries(wl.globals ?? {})) globalThis[k] = v;
	const mod = await import(pathToFileURL(file).href);
	const ctx = { file, exp };
	const fn = wl.setup ? await wl.setup(mod, exp, ctx) : mod[exp];
	if (typeof fn !== 'function') throw new Error(`${exp} is not a function in ${file}`);
	let cases = wl.cases(ctx);
	const fresh = !!wl.fresh;
	const allocated = () => v8.getHeapStatistics().total_allocated_bytes;
	const gc = await gc_tracker();

	// serialise results
	const ser = (v, seen = new Set()) => {
		if (v === undefined) return 'undefined';
		if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(v);
		if (typeof v === 'bigint') return `${v}n`;
		if (typeof v === 'string') return JSON.stringify(v);
		if (typeof v === 'function') return `[fn ${v.name}]`;
		if (typeof v === 'symbol') return v.toString();
		if (v === null || typeof v !== 'object') return String(v);
		if (seen.has(v)) return '[cycle]';
		seen.add(v);
		let out;
		if (v instanceof Date) out = `Date(${v.getTime()})`;
		else if (v instanceof RegExp) out = String(v);
		else if (v instanceof Map) out = `Map{${[...v].map(([k, x]) => `${ser(k, seen)}=>${ser(x, seen)}`).join(',')}}`;
		else if (v instanceof Set) out = `Set{${[...v].map((x) => ser(x, seen)).join(',')}}`;
		else if (ArrayBuffer.isView(v)) out = `${v.constructor.name}[${Array.from(/** @type {any} */ (v)).join(',')}]`;
		else if (Array.isArray(v)) out = `[${v.map((x) => ser(x, seen)).join(',')}]`;
		else out = `${v.constructor && v.constructor !== Object ? v.constructor.name : ''}{${Object.keys(v).map((k) => `${JSON.stringify(k)}:${ser(v[k], seen)}`).join(',')}}`;
		seen.delete(v);
		return out;
	};
	let is_async = false;
	const first = [];
	for (const args of cases) {
		let r = fn(...args);
		if (r && typeof r.then === 'function') (is_async = true), (r = await r);
		first.push(ser(r));
	}
	if (fresh) cases = wl.cases(ctx);
	const hash = createHash('sha1').update(first.join('\n')).digest('hex').slice(0, 16);
	let sink = 0;
	const op = is_async
		? async () => {
				for (let i = 0; i < cases.length; i++) if ((await fn(...cases[i])) === sink) sink++;
			}
		: () => {
				for (let i = 0; i < cases.length; i++) if (fn(...cases[i]) === sink) sink++;
			};
	const refresh = () => {
		if (fresh) cases = wl.cases(ctx);
	};
	parentPort.postMessage({ ncases: cases.length, hash, async: is_async, first });
	let released = 0;
	parentPort.on('message', async (msg) => {
		if (msg.cmd === 'warmup') {
			const end = performance.now() + cfg.warmup_ms;
			while (performance.now() < end) {
				await op();
				refresh();
			}
			return parentPort.postMessage({ ok: true });
		}
		if (msg.cmd === 'calibrate') {
			let n = 1;
			for (;;) {
				const t0 = performance.now();
				for (let i = 0; i < n; i++) {
					await op();
					refresh();
				}
				if (performance.now() - t0 >= cfg.batch_ms || n > 1e7) break;
				n *= 2;
			}
			return parentPort.postMessage({ per_batch: n });
		}
		if (msg.cmd === 'alloc') {
			// estimate bytes/op: >= 200 ops and >= 4 MB (the counter moves in steps of up to a few
			// hundred KB, so a short estimate can be far off), reading the counter every 50 ops
			const a0 = allocated();
			const t0 = performance.now();
			let n = 0;
			while (n < 200 || (allocated() - a0 < 4 * 1048576 && performance.now() - t0 < 1000)) {
				for (let i = 0; i < 50; i++) {
					if (is_async) await op();
					else op();
					refresh();
				}
				n += 50;
			}
			const est = Math.max(1, (allocated() - a0) / n);
			const res = await alloc_windows({
				est,
				gc,
				target_mb: cfg.alloc_mb,
				windows: cfg.alloc_windows,
				min_n: 100,
				// fresh mode: argument sets built before the window (at most 5000 of them)
				max_n: fresh ? 5000 : 1e7,
				make_batch: (N) => (fresh ? Array.from({ length: N }, () => wl.cases(ctx)) : N),
				run_batch: fresh
					? is_async
						? async (sets) => {
								for (const c of sets) {
									cases = c;
									await op();
								}
							}
						: (sets) => {
								for (const c of sets) {
									cases = c;
									op();
								}
							}
					: is_async
						? async (N) => {
								for (let i = 0; i < N; i++) await op();
							}
						: (N) => {
								for (let i = 0; i < N; i++) op();
							}
			});
			return parentPort.postMessage(res);
		}
		if (msg.cmd === 'round') {
			gc.reset();
			const win = [];
			for (let k = 0; k < cfg.iters; k++) {
				let g;
				while ((g = Atomics.load(S, 0)) <= released) Atomics.wait(S, 0, g);
				released++;
				const t0 = performance.now();
				for (let i = 0; i < msg.per_batch; i++) {
					if (is_async) await op();
					else op();
					if (fresh) {
						// untimed argument rebuild
						const r0 = performance.now();
						refresh();
						win.push(['skip', r0, performance.now()]);
					}
				}
				win.push(['batch', t0, performance.now()]);
				Atomics.add(S, 1, 1);
				Atomics.notify(S, 1);
			}
			await gc.flush();
			const batches = win.filter((w) => w[0] === 'batch');
			const skips = win.filter((w) => w[0] === 'skip');
			const per_op = batches.map(([, a, b]) => {
				let t = b - a;
				for (const [, s0, s1] of skips) if (s0 >= a && s1 <= b) t -= s1 - s0;
				for (const { start, dur } of gc.log) if (start >= a && start < b) t -= dur;
				return t / msg.per_batch;
			});
			return parentPort.postMessage({ per_op, sink: sink < 0 ? sink : 0 });
		}
	});
}
