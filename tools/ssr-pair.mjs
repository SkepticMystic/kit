#!/usr/bin/env node
// ssr-pair: paired A/B of kit's production `server.respond(request)`, per request type.
//
//   node tools/ssr-pair.mjs A B [--gens 6] [--rounds 5] [--iters 30] [--warmup 200] [--filter RE]
//                               [--alloc-mb 16] [--alloc-windows 5] [--cpu auto|N|none] [--no-iso]
//                               [--assets] [--out FILE.json]
//   A, B: variant names under out/ssr-builds/ (tools/build-ssr.mjs). A/A control: build the same
//   repo twice under two names (base, base2) and pair them.
//
// Method (work, not wall time — see CONVENTIONS.md and README-ssr.md):
//  * Each variant runs in its own worker_thread (own V8 isolate, heap, GC, hidden classes; `--iso`
//    is accepted and is the default; `--no-iso` loads both builds into one isolate instead).
//    Workers take turns request by request, handed over with Atomics (only one runs at a time),
//    ABBA: pair k runs A then B, pair k+1 B then A; the start flips every round.
//  * Generations: the two workers are torn down and recreated --gens times, the worker slot order
//    swapped every generation. Two isolates of the same code can settle into JIT states a few %
//    apart, and the second slot showed a small bias in A/A runs; fresh pairs average the former and
//    the swap cancels the latter. The per-generation ratios are printed: their spread is the
//    isolate-level noise.
//  * Process is `node --single-threaded --no-incremental-marking` (all GC work on the measured
//    thread, and in atomic pauses: incremental marking would run marking steps and the marking
//    write barrier inside the mutator windows, making whole stretches of one isolate 2x slower) and
//    pinned to one core (`taskset`, `--cpu auto` = the idlest core, picked after taking the lock).
//  * Mutator ms per request = performance.now() around `await server.respond(req)` + draining the
//    body, minus GC pauses starting inside that window. Requests do no I/O; the only idle inside a
//    window is the `stream` page's setImmediate hop (µs).
//  * Alloc per request: V8 total_allocated_bytes over back-to-back windows of >= --alloc-mb MB,
//    --alloc-windows per variant per generation, after the timed rounds (warmest code), windows
//    holding a major GC set aside, median.
//  * Responses: status + headers + body hashed per type and compared across variants (and each
//    variant with itself), the per-request CSP nonce normalised. `--assets` also normalises hashed
//    asset file names (needed when B changes kit's *client* runtime).
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { performance } from 'node:perf_hooks';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { suite, fingerprint } from './ssr-requests.mjs';
import { BUILDS, HERE, alloc_windows, gc_tracker, median, min, parse_args, pct, reexec } from './ssr-lib.mjs';

const FLAGS = ['iso', 'no-iso', 'assets', 'help'];

if (isMainThread) {
	const { pos, opts } = parse_args(process.argv.slice(2), FLAGS);
	reexec({ single_threaded: true, lock: true, node_flags: ['--no-incremental-marking'], cpu: /** @type {string} */ (opts.cpu ?? 'auto') });
	const [A, B] = pos;
	if (!A || !B || A === B || opts.help) {
		console.error('usage: node tools/ssr-pair.mjs A B [--gens 6] [--rounds 5] [--iters 30] [--warmup 200] [--filter RE] [--alloc-mb 16] [--alloc-windows 5] [--cpu auto|N|none] [--no-iso] [--assets] [--out FILE]');
		console.error('(two different variant names; for an A/A control build the same repo twice under two names)');
		process.exit(2);
	}
	const cfg = {
		gens: Number(opts.gens ?? 6),
		rounds: Number(opts.rounds ?? 5),
		iters: Number(opts.iters ?? 30),
		warmup: Number(opts.warmup ?? 200),
		filter: /** @type {string} */ (opts.filter ?? ''),
		alloc_mb: Number(opts['alloc-mb'] ?? 16),
		alloc_windows: Number(opts['alloc-windows'] ?? 5),
		iso: !opts['no-iso'],
		assets: !!opts.assets
	};
	for (const v of [A, B]) if (!fs.existsSync(path.join(BUILDS, v, 'server/bench-server.js'))) throw new Error(`no build for ${v}: run tools/build-ssr.mjs ${v} <repo>`);
	const meta = Object.fromEntries([A, B].map((v) => [v, JSON.parse(fs.readFileSync(path.join(BUILDS, v, 'meta.json'), 'utf8'))]));
	const types = suite(meta[A]).map((d) => d.name).filter((n) => !cfg.filter || new RegExp(cfg.filter).test(n));
	const NT = types.length;
	console.log(`ssr-pair ${A} vs ${B}: ${NT} request types, ${cfg.gens} generations x ${cfg.rounds} rounds x ${cfg.iters} pairs, warmup ${cfg.warmup}/type, ${cfg.iso ? 'one worker (isolate) per variant' : 'ONE shared isolate (--no-iso)'}, cpu ${process.env.KIT_BENCH_CPU ?? 'unpinned'}, node ${process.version}`);
	for (const v of [A, B]) console.log(`  ${v}: ${meta[v].repo} @ ${meta[v].git.head} (${meta[v].git.branch}${meta[v].git.dirty_files_in_kit_src ? `, ${meta[v].git.dirty_files_in_kit_src} dirty files in kit src` : ''}), built ${meta[v].built_at}`);

	/** create the two sides of one generation, in slot order */
	async function spawn(slots) {
		/** @type {Record<string, { call: (msg: any) => Promise<any>, S: Int32Array, runner?: any, terminate: () => Promise<any> | void }>} */
		const W = {};
		for (const v of slots) {
			const S = new Int32Array(new SharedArrayBuffer(8));
			if (cfg.iso) {
				const w = new Worker(new URL(import.meta.url), { workerData: { variant: v, types, S, cfg } });
				w.on('error', (e) => {
					console.error(`worker ${v} failed:`, e);
					process.exit(1);
				});
				await new Promise((r) => w.once('message', r));
				W[v] = { call: (msg) => new Promise((res) => (w.once('message', res), w.postMessage(msg))), S, terminate: () => w.terminate() };
			} else {
				const runner = await make_runner(v, types, cfg, null);
				W[v] = { call: (msg) => runner.handle(msg), S, runner, terminate: () => {} };
			}
		}
		return W;
	}

	const T = { [A]: types.map(() => []), [B]: types.map(() => []) };
	const GC = { [A]: types.map(() => []), [B]: types.map(() => []) };
	const AW = { [A]: types.map(() => []), [B]: types.map(() => []) };
	const per_gen = [];
	let fp = null;
	const verdict = {};
	const step = (W, v) => {
		const S = W[v].S;
		const target = Atomics.add(S, 0, 1) + 1;
		Atomics.notify(S, 0);
		let d;
		while ((d = Atomics.load(S, 1)) < target) Atomics.wait(S, 1, d);
	};
	let round = 0;
	for (let gen = 0; gen < cfg.gens; gen++) {
		const slots = gen % 2 ? [B, A] : [A, B];
		const W = await spawn(slots);
		for (const v of slots) await W[v].call({ cmd: 'warmup' });
		if (gen === 0) {
			fp = {};
			for (const v of slots) fp[v] = await W[v].call({ cmd: 'verify' });
			for (const t of types) {
				const a = fp[A][t], b = fp[B][t];
				verdict[t] = !a.stable || !b.stable ? 'UNSTABLE' : a.hash === b.hash ? 'same' : a.hash_assets === b.hash_assets ? 'same*' : 'DIFF';
				if (verdict[t] === 'DIFF' || verdict[t] === 'UNSTABLE') {
					console.log(`!! ${t}: responses differ (${verdict[t]}): status ${a.status}/${b.status}`);
					const la = a.text.split('\n'), lb = b.text.split('\n');
					for (let i = 0; i < Math.max(la.length, lb.length); i++) {
						if (la[i] !== lb[i]) {
							console.log(`   first difference at line ${i + 1}:\n   ${A}: ${(la[i] ?? '<eof>').slice(0, 300)}\n   ${B}: ${(lb[i] ?? '<eof>').slice(0, 300)}`);
							break;
						}
					}
				}
			}
		}
		const gT = { [A]: types.map(() => []), [B]: types.map(() => []) };
		for (let r = 0; r < cfg.rounds; r++, round++) {
			let res;
			if (cfg.iso) {
				// 'begin' builds each worker's first request before any timing starts
				await Promise.all([A, B].map((v) => W[v].call({ cmd: 'begin' })));
				const pending = [A, B].map((v) => W[v].call({ cmd: 'round' }));
				for (let ti = 0; ti < NT; ti++) for (let k = 0; k < cfg.iters; k++) for (const v of (k + round) % 2 ? [B, A] : [A, B]) step(W, v);
				res = await Promise.all(pending);
			} else {
				res = await run_round_same_isolate(W, A, B, NT, cfg, round);
			}
			[A, B].forEach((v, i) => {
				for (let ti = 0; ti < NT; ti++) {
					T[v][ti].push(...res[i].mut[ti]);
					gT[v][ti].push(...res[i].mut[ti]);
					GC[v][ti].push(...res[i].gc[ti]);
				}
			});
		}
		// allocation windows last: the code is warmest here (allocation drops as the JIT optimizes)
		for (const v of slots) {
			const r = await W[v].call({ cmd: 'alloc' });
			types.forEach((t, ti) => AW[v][ti].push(...r[t].windows.map((w) => ({ ...w, gen }))));
		}
		for (const v of slots) await W[v].terminate();
		const ratios = types.map((_, ti) => median(gT[B][ti]) / median(gT[A][ti]));
		const g = Math.exp(ratios.reduce((a, x) => a + Math.log(x), 0) / NT);
		const gal = (v, ti) => median(AW[v][ti].filter((w) => w.gen === gen).map((w) => w.per));
		const aratios = types.map((_, ti) => gal(B, ti) / gal(A, ti));
		const ga = Math.exp(aratios.reduce((a, x) => a + Math.log(x), 0) / NT);
		per_gen.push({ slots, gmean_median_ratio: g, ratios, gmean_alloc_ratio: ga, alloc_ratios: aratios });
		console.log(`gen ${gen + 1} (slots ${slots.join(', ')}): ${B} vs ${A} per-type medians, geometric mean ${pct(g)} [types ${pct(Math.min(...ratios))}..${pct(Math.max(...ratios))}]; alloc ${pct(ga)} [${pct(Math.min(...aratios))}..${pct(Math.max(...aratios))}]`);
	}

	// report
	const q = (xs, p) => {
		const s = [...xs].sort((a, b) => a - b);
		return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))];
	};
	const amed = (ws) => {
		const clean = ws.filter((w) => !w.major);
		return median((clean.length >= ws.length / 2 ? clean : ws).map((w) => w.per));
	};
	const rows = [];
	for (let ti = 0; ti < NT; ti++) {
		const t = types[ti];
		const a = T[A][ti], b = T[B][ti];
		const pairs = a.map((x, i) => b[i] / x);
		const arange = (v) => {
			const xs = AW[v][ti].filter((w) => !w.major).map((w) => w.per);
			return xs.length ? (Math.max(...xs) - Math.min(...xs)) / median(xs) : NaN;
		};
		rows.push({
			type: t,
			resp: verdict[t],
			status: fp[A][t].status,
			bytes: fp[A][t].bytes,
			alloc: { [A]: amed(AW[A][ti]), [B]: amed(AW[B][ti]), ratio: amed(AW[B][ti]) / amed(AW[A][ti]), range: { [A]: arange(A), [B]: arange(B) }, excluded: { [A]: AW[A][ti].filter((w) => w.major).length, [B]: AW[B][ti].filter((w) => w.major).length }, windows: { [A]: AW[A][ti], [B]: AW[B][ti] } },
			min: { [A]: min(a), [B]: min(b), ratio: min(b) / min(a) },
			median: { [A]: median(a), [B]: median(b), ratio: median(b) / median(a) },
			paired: { median: median(pairs), p25: q(pairs, 0.25), p75: q(pairs, 0.75) },
			gen_ratios: per_gen.map((g) => g.ratios[ti]),
			gc_ms: { [A]: GC[A][ti].reduce((x, y) => x + y, 0) / GC[A][ti].length, [B]: GC[B][ti].reduce((x, y) => x + y, 0) / GC[B][ti].length },
			samples: a.length
		});
	}
	const pad = (s, n) => String(s).padStart(n);
	const kbs = (x) => (x / 1024).toFixed(1);
	const nwin = cfg.gens * cfg.alloc_windows;
	console.log(`\nper request type (${cfg.gens * cfg.rounds * cfg.iters} paired requests each; ms = mutator time, GC pauses excluded; alloc = median of ${nwin} windows of >=${cfg.alloc_mb} MB per variant, major-GC windows set aside; gens = range of the per-generation median ratios)`);
	console.log(`${'type'.padEnd(13)} resp   ${pad(`alloc KB ${A}`, 14)} ${pad(B, 9)} ${pad('B/A', 8)} | ${pad(`min ms ${A}`, 13)} ${pad(B, 8)} ${pad('B/A', 8)} | ${pad(`med ms ${A}`, 13)} ${pad(B, 8)} ${pad('B/A', 8)} | ${pad('paired med [IQR]', 28)} | gens`);
	for (const r of rows) {
		console.log(
			`${r.type.padEnd(13)} ${r.resp.padEnd(6)} ${pad(kbs(r.alloc[A]), 14)} ${pad(kbs(r.alloc[B]), 9)} ${pad(pct(r.alloc.ratio), 8)} | ${pad(r.min[A].toFixed(4), 13)} ${pad(r.min[B].toFixed(4), 8)} ${pad(pct(r.min.ratio), 8)} | ${pad(r.median[A].toFixed(4), 13)} ${pad(r.median[B].toFixed(4), 8)} ${pad(pct(r.median.ratio), 8)} | ${pad(pct(r.paired.median), 8)} [${pct(r.paired.p25)}, ${pct(r.paired.p75)}] | ${pct(Math.min(...r.gen_ratios))}..${pct(Math.max(...r.gen_ratios))}`
		);
	}
	const gmean = (xs) => Math.exp(xs.reduce((a, x) => a + Math.log(x), 0) / xs.length);
	const summary = {
		alloc: gmean(rows.map((r) => r.alloc.ratio)),
		min: gmean(rows.map((r) => r.min.ratio)),
		median: gmean(rows.map((r) => r.median.ratio)),
		paired: gmean(rows.map((r) => r.paired.median)),
		gens: per_gen.map((g) => g.gmean_median_ratio),
		alloc_range_max: Math.max(...rows.flatMap((r) => [r.alloc.range[A], r.alloc.range[B]])),
		alloc_windows_excluded: rows.reduce((a, r) => a + r.alloc.excluded[A] + r.alloc.excluded[B], 0)
	};
	console.log(`== ${B} vs ${A} (geometric mean over ${NT} types): alloc ${pct(summary.alloc)}  min ${pct(summary.min)}  median ${pct(summary.median)}  paired-median ${pct(summary.paired)}   per-generation medians ${pct(Math.min(...summary.gens))}..${pct(Math.max(...summary.gens))}`);
	console.log(`   alloc windows: max within-variant range ${(summary.alloc_range_max * 100).toFixed(2)}% (clean windows), ${summary.alloc_windows_excluded} of ${rows.length * 2 * nwin} set aside for a major GC`);
	console.log(`responses: ${Object.values(verdict).filter((x) => x === 'same').length}/${NT} identical${Object.values(verdict).some((x) => x === 'same*') ? `, ${Object.values(verdict).filter((x) => x === 'same*').length} identical up to hashed asset names (same*)` : ''} (CSP nonces normalised)${Object.values(verdict).some((x) => x === 'DIFF' || x === 'UNSTABLE') ? '  !! SOME DIFFER' : ''}`);
	const out = /** @type {string} */ (opts.out ?? path.join(HERE, 'out/ssr-pair', `${A}-vs-${B}.json`));
	fs.mkdirSync(path.dirname(out), { recursive: true });
	fs.writeFileSync(out, JSON.stringify({ A, B, types, cfg, cpu: process.env.KIT_BENCH_CPU ?? null, node: process.version, meta, summary, per_gen, rows, raw: { mutator_ms: T, gc_ms: GC } }) + '\n');
	console.log(`wrote ${path.relative(process.cwd(), out)}`);
} else {
	const { variant, types, S, cfg } = workerData;
	const runner = await make_runner(variant, types, cfg, S);
	parentPort.on('message', async (msg) => parentPort.postMessage(await runner.handle(msg)));
	parentPort.postMessage('ready');
}

/** In-isolate side: loads one build, runs the commands. */
async function make_runner(variant, types, cfg, S) {
	const dir = path.join(BUILDS, variant);
	const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
	const { server } = await import(path.join(dir, 'server/bench-server.js'));
	await server.init({ env: {} });
	const defs = suite(meta).filter((d) => types.includes(d.name));
	defs.sort((a, b) => types.indexOf(a.name) - types.indexOf(b.name));
	const opts = { getClientAddress: () => '127.0.0.1' };
	const allocated = () => v8.getHeapStatistics().total_allocated_bytes;
	const gc = await gc_tracker();
	let sink = 0;
	const run = async (req) => {
		const res = await server.respond(req, opts);
		const buf = await res.arrayBuffer();
		sink += buf.byteLength + res.status;
	};
	let released = 0;
	/** this round's timing windows: type index, t0, t1 */
	let win = [];
	let next = null;
	const begin_round = () => {
		gc.reset();
		win = [];
		next = defs[0].make();
	};
	/** one timed request of type ti; then builds the request for type `then` (-1: none) outside the window */
	const timed_one = async (ti, then) => {
		const req = next ?? defs[ti].make();
		const t0 = performance.now();
		await run(req);
		const t1 = performance.now();
		win.push(ti, t0, t1);
		next = then >= 0 ? defs[then].make() : null;
	};
	const end_round = async () => {
		await gc.flush();
		const n = win.length / 3;
		const gcw = new Float64Array(n);
		// subtract each gc pause from the window it starts in (windows are chronological, never overlap)
		const order = [...gc.log].sort((x, y) => x.start - y.start);
		let j = 0;
		for (const { start, dur } of order) {
			while (j < n && win[3 * j + 2] <= start) j++;
			if (j < n && start >= win[3 * j + 1]) gcw[j] += dur;
		}
		const mut = defs.map(() => []), gcs = defs.map(() => []);
		for (let i = 0; i < n; i++) {
			const ti = win[3 * i];
			mut[ti].push(win[3 * i + 2] - win[3 * i + 1] - gcw[i]);
			gcs[ti].push(gcw[i]);
		}
		return { mut, gc: gcs, sink: sink < 0 ? sink : 0 };
	};
	const handle = async (msg) => {
		if (msg.cmd === 'warmup') {
			for (let i = 0; i < cfg.warmup; i++) for (const d of defs) await run(d.make());
			return { ok: true };
		}
		if (msg.cmd === 'verify') {
			const out = {};
			for (const d of defs) {
				const f = [];
				for (let i = 0; i < 2; i++) {
					const res = await server.respond(d.make(), opts);
					const bytes = new Uint8Array(await res.arrayBuffer());
					f.push({ ...fingerprint(res, bytes), hash_assets: fingerprint(res, bytes, { assets: true }).hash, bytes: bytes.length });
				}
				const hash = cfg.assets ? f[0].hash_assets : f[0].hash;
				out[d.name] = { hash, hash_assets: f[0].hash_assets, stable: f[0].hash === f[1].hash, status: f[0].status, bytes: f[0].bytes, text: `${f[0].status}\n${f[0].headers.join('\n')}\n\n${f[0].body}` };
			}
			return out;
		}
		if (msg.cmd === 'alloc') {
			const out = {};
			for (const d of defs) {
				const est_reqs = Array.from({ length: 20 }, () => d.make());
				const a0 = allocated();
				for (const r of est_reqs) await run(r);
				const est = (allocated() - a0) / 20;
				out[d.name] = await alloc_windows({
					est,
					gc,
					target_mb: cfg.alloc_mb,
					windows: cfg.alloc_windows,
					make_batch: (n) => Array.from({ length: n }, () => d.make()),
					run_batch: async (reqs) => {
						for (const r of reqs) await run(r);
					}
				});
			}
			return out;
		}
		if (msg.cmd === 'begin') {
			begin_round();
			return { ok: true };
		}
		if (msg.cmd === 'round') {
			// worker mode: run this round's plan, each request released by the main thread (Atomics)
			for (let ti = 0; ti < defs.length; ti++) {
				for (let k = 0; k < cfg.iters; k++) {
					let g;
					while ((g = Atomics.load(S, 0)) <= released) Atomics.wait(S, 0, g);
					released++;
					await timed_one(ti, k + 1 < cfg.iters ? ti : ti + 1 < defs.length ? ti + 1 : -1);
					Atomics.add(S, 1, 1);
					Atomics.notify(S, 1);
				}
			}
			return end_round();
		}
		throw new Error(`unknown cmd ${msg.cmd}`);
	};
	return { handle, begin_round, timed_one, end_round };
}

/** --no-iso: both builds in this isolate; alternate them request by request (same ABBA order) */
async function run_round_same_isolate(W, A, B, NT, cfg, round) {
	const R = { [A]: W[A].runner, [B]: W[B].runner };
	for (const v of [A, B]) R[v].begin_round();
	for (let ti = 0; ti < NT; ti++) {
		for (let k = 0; k < cfg.iters; k++) {
			const then = k + 1 < cfg.iters ? ti : ti + 1 < NT ? ti + 1 : -1;
			for (const v of (k + round) % 2 ? [B, A] : [A, B]) await R[v].timed_one(ti, then);
		}
	}
	return [await R[A].end_round(), await R[B].end_round()];
}
