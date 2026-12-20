// Shared helpers for the SSR tools (build-ssr, ssr-pair, ssr-alloc, dev-req, fn-pair).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const HERE = path.dirname(path.dirname(new URL(import.meta.url).pathname));
export const LOCK = path.join(HERE, '.bench.lock');
export const BASE_REPO = process.env.KIT_REPO || path.resolve(HERE, '../kit');
export const APP_SRC = path.join(HERE, 'apps/ssr');
export const BUILDS = path.join(HERE, 'out/ssr-builds');
export const WORK = path.join(HERE, 'out/ssr-work');

/** pids of this process and all its ancestors */
function ancestors() {
	const pids = new Set();
	let pid = process.pid;
	while (pid > 1 && !pids.has(pid)) {
		pids.add(pid);
		try {
			const m = /PPid:\s*(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8'));
			pid = m ? Number(m[1]) : 0;
		} catch {
			break;
		}
	}
	return pids;
}

/** true if the bench lock is held by this process or one of its ancestors (e.g. `flock ... node tool`) */
function lock_held_by_ancestor() {
	if (!fs.existsSync(LOCK)) return false;
	const ino = fs.statSync(LOCK).ino;
	const mine = ancestors();
	for (const line of fs.readFileSync('/proc/locks', 'utf8').split('\n')) {
		// "1: FLOCK  ADVISORY  WRITE 12345 fd:01:1234567 0 EOF"
		const f = line.trim().split(/\s+/);
		if (f[1] !== 'FLOCK') continue; // '->' lines are waiters, not holders
		const pid = Number(f[4]);
		const dev_ino = f[5] ?? '';
		if (dev_ino.endsWith(`:${ino}`) && mine.has(pid)) return true;
	}
	return false;
}

/** the least busy CPU (by idle share over ~300 ms of /proc/stat), excluding cpu0 */
export function idlest_cpu() {
	const read = () =>
		fs.readFileSync('/proc/stat', 'utf8').split('\n').filter((l) => /^cpu\d+ /.test(l)).map((l) => {
			const f = l.split(/\s+/);
			const v = f.slice(1).map(Number);
			return { cpu: Number(f[0].slice(3)), idle: v[3] + (v[4] ?? 0), total: v.reduce((a, b) => a + b, 0) };
		});
	const a = read();
	Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300);
	const b = read();
	let best = -1, best_idle = -1;
	for (let i = 0; i < b.length; i++) {
		if (b[i].cpu === 0) continue;
		const idle = (b[i].idle - a[i].idle) / Math.max(1, b[i].total - a[i].total);
		if (idle > best_idle) (best = b[i].cpu), (best_idle = idle);
	}
	return best;
}

/**
 * Heavy tools run under the shared bench lock, niced, optionally pinned to one CPU (`taskset`), and
 * (for measurement) with `node --single-threaded` so that GC work happens on the measured threads,
 * not on V8 helper threads. Re-execs the current script as needed; returns only in the final process.
 * The lock is skipped if an ancestor already holds it (`flock .bench.lock node tools/x.mjs` works too).
 * @param {{ single_threaded?: boolean, lock?: boolean, node_flags?: string[], cpu?: string | null }} opts
 *   cpu: 'auto' (idlest core, chosen after the lock is taken), a core number, or 'none'/null
 */
export function reexec({ single_threaded = false, lock = true, node_flags = [], cpu = null } = {}) {
	const want_flags = [...(single_threaded ? ['--single-threaded'] : []), ...node_flags];
	const missing = want_flags.filter((f) => !process.execArgv.includes(f));
	const node_cmd = [process.execPath, ...missing, ...process.execArgv, ...process.argv.slice(1)];
	const run = (cmd, env = process.env) => {
		const r = spawnSync(cmd[0], cmd.slice(1), { stdio: 'inherit', env });
		process.exit(r.status ?? 1);
	};
	if (lock && !lock_held_by_ancestor()) {
		process.stderr.write(`[${path.basename(process.argv[1])}] waiting for ${LOCK} ...\n`);
		run(['flock', LOCK, 'nice', '-n', '5', ...node_cmd]);
	}
	if (cpu && cpu !== 'none' && process.env.KIT_BENCH_CPU === undefined) {
		const n = cpu === 'auto' ? idlest_cpu() : Number(cpu);
		run(['taskset', '-c', String(n), ...node_cmd], { ...process.env, KIT_BENCH_CPU: String(n) });
	}
	if (missing.length) run(node_cmd);
}

/** tiny argv parser: positional args plus --key value / --flag */
export function parse_args(argv, flags = []) {
	const pos = [];
	/** @type {Record<string, string | boolean>} */
	const opts = {};
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (a.startsWith('--')) {
			const k = a.slice(2);
			if (flags.includes(k)) opts[k] = true;
			else opts[k] = argv[++i];
		} else pos.push(a);
	}
	return { pos, opts };
}

export function git_desc(repo) {
	const run = (...args) => spawnSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).stdout?.trim() ?? '';
	const head = run('rev-parse', '--short=10', 'HEAD');
	const branch = run('rev-parse', '--abbrev-ref', 'HEAD');
	const dirty = run('status', '--porcelain', '--', 'packages/kit/src').split('\n').filter(Boolean).length;
	return { head, branch, dirty_files_in_kit_src: dirty };
}

export const sum = (xs) => xs.reduce((a, b) => a + b, 0);
export const median = (xs) => {
	const s = [...xs].sort((a, b) => a - b);
	const n = s.length;
	return n === 0 ? NaN : n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2;
};
export const min = (xs) => xs.reduce((a, b) => Math.min(a, b), Infinity);
export const pct = (r) => `${r >= 1 ? '+' : ''}${((r - 1) * 100).toFixed(2)}%`;
export const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

const SHARED = ['svelte', 'vite', '@sveltejs/vite-plugin-svelte'];

/**
 * Temp copy of apps/ssr at `work_app` whose node_modules is wired to `kit_repo`'s packages/kit
 * (see build-ssr.mjs header): @sveltejs/kit = package.json + a copy of src/ (no specs/fixtures);
 * svelte, vite, vite-plugin-svelte from the base repo; every other kit dependency from the variant.
 * @param {string} work_app
 * @param {string} kit_repo
 */
export function make_app(work_app, kit_repo) {
	const kit_pkg = path.join(kit_repo, 'packages/kit');
	if (!fs.existsSync(path.join(kit_pkg, 'package.json'))) throw new Error(`${kit_pkg}/package.json not found`);
	if (!fs.existsSync(path.join(kit_pkg, 'node_modules'))) throw new Error(`${kit_pkg}/node_modules missing: run pnpm install in ${kit_repo}`);
	const base_nm = path.join(BASE_REPO, 'packages/kit/node_modules');
	fs.rmSync(work_app, { recursive: true, force: true });
	fs.cpSync(APP_SRC, work_app, {
		recursive: true,
		filter: (src) => !/(^|\/)(node_modules|\.svelte-kit|build)(\/|$)/.test(path.relative(APP_SRC, src))
	});
	const nm = path.join(work_app, 'node_modules');
	const kit_dst = path.join(nm, '@sveltejs/kit');
	fs.mkdirSync(kit_dst, { recursive: true });
	fs.copyFileSync(path.join(kit_pkg, 'package.json'), path.join(kit_dst, 'package.json'));
	fs.copyFileSync(path.join(kit_pkg, 'svelte-kit.js'), path.join(kit_dst, 'svelte-kit.js'));
	fs.symlinkSync(path.join(kit_pkg, 'types'), path.join(kit_dst, 'types'));
	fs.cpSync(path.join(kit_pkg, 'src'), path.join(kit_dst, 'src'), {
		recursive: true,
		filter: (src) => !/\.spec\.[jt]s$/.test(src) && !/(^|\/)(test|fixtures)(\/|$)/.test(path.relative(kit_pkg, src))
	});
	const link = (name, target) => {
		const dst = path.join(nm, name);
		fs.mkdirSync(path.dirname(dst), { recursive: true });
		fs.rmSync(dst, { recursive: true, force: true });
		fs.symlinkSync(fs.realpathSync(target), dst);
	};
	const variant_nm = path.join(kit_pkg, 'node_modules');
	for (const e of fs.readdirSync(variant_nm)) {
		if (e.startsWith('.')) continue;
		if (e.startsWith('@')) {
			for (const s of fs.readdirSync(path.join(variant_nm, e))) {
				const name = `${e}/${s}`;
				if (!SHARED.includes(name)) link(name, path.join(variant_nm, name));
			}
		} else if (!SHARED.includes(e)) link(e, path.join(variant_nm, e));
	}
	for (const name of SHARED) link(name, path.join(base_nm, name));
	return nm;
}

/**
 * GC pauses of this isolate (PerformanceObserver 'gc'; entries arrive asynchronously, so `flush()`
 * before reading entries for a window that ran synchronously).
 */
export async function gc_tracker() {
	const { PerformanceObserver, constants } = await import('node:perf_hooks');
	/** @type {{ start: number, dur: number, kind: number }[]} */
	const log = [];
	new PerformanceObserver((l) => {
		for (const e of l.getEntries()) log.push({ start: e.startTime, dur: e.duration, kind: /** @type {any} */ (e).detail?.kind });
	}).observe({ entryTypes: ['gc'] });
	return {
		log,
		reset: () => void (log.length = 0),
		flush: () => new Promise((r) => setTimeout(r, 20)),
		/** number of major (mark-compact) GCs starting in [t0, t1) */
		majors: (t0, t1) => log.filter((e) => e.start >= t0 && e.start < t1 && e.kind === constants.NODE_PERFORMANCE_GC_MAJOR).length
	};
}

/**
 * Bytes allocated per op from back-to-back windows. V8's `total_allocated_bytes` moves in
 * allocation-buffer steps (a single reading is off by up to ~100+ KB) and also counts what GC
 * copies (a window holding a mark-compact can read several MB high), so: windows of >= target_mb,
 * `windows` of them, windows with a major GC set aside, median of the rest. Allocation per request
 * also depends on the isolate's JIT state (escape analysis, inlining): it drifts down while code
 * warms up and can settle a few % apart in two isolates; measure warm, across several isolates.
 * @param {{ make_batch: (n: number) => any, run_batch: (batch: any) => Promise<void> | void, est: number, gc: any, target_mb?: number, windows?: number, min_n?: number, max_n?: number }} o
 *   est: estimated bytes per op (from a warm run); make_batch builds the inputs untimed
 */
export async function alloc_windows({ make_batch, run_batch, est, gc, target_mb = 16, windows = 5, min_n = 20, max_n = 5000 }) {
	const v8 = await import('node:v8');
	const allocated = () => v8.getHeapStatistics().total_allocated_bytes;
	const n = Math.min(max_n, Math.max(min_n, Math.ceil((target_mb * 1048576) / Math.max(1, est))));
	const all = [];
	for (let w = 0; w < windows; w++) {
		const batch = make_batch(n);
		await gc.flush();
		const t0 = performance.now();
		const a0 = allocated();
		const r = run_batch(batch);
		if (r) await r; // sync batches stay free of promise allocations
		const per = (allocated() - a0) / n;
		const t1 = performance.now();
		await gc.flush();
		all.push({ per, major: gc.majors(t0, t1) });
	}
	const clean = all.filter((x) => !x.major).map((x) => x.per);
	const use = clean.length >= Math.ceil(windows / 2) ? clean : all.map((x) => x.per);
	const s = [...use].sort((a, b) => a - b);
	const med = s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
	return { n, median: med, windows: all, spread: (s.at(-1) - s[0]) / med, excluded: all.length - use.length };
}
