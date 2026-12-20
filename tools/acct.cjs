// Per-thread work accounting, preloaded with `--require` into every node process and worker thread
// of a run (workers inherit execArgv, so kit's analyse/prerender workers are covered). Keeps one
// JSON file per thread in $KB_ACCT_DIR: thread CPU (user+sys), V8 bytes allocated, GCs, and for the
// main thread the whole process's CPU (all threads: Rolldown's Rust threads, V8 helpers) and max
// RSS. Snapshots every 500 ms as well as at exit. Adapted from sc-bench/acct.cjs.
'use strict';
const dir = process.env.KB_ACCT_DIR;
if (dir) {
	const fs = require('fs');
	const path = require('path');
	const v8 = require('v8');
	const { threadId, isMainThread } = require('worker_threads');
	let gcCount = 0;
	let gcMs = 0;
	try {
		const { PerformanceObserver } = require('perf_hooks');
		new PerformanceObserver((list) => {
			for (const e of list.getEntries()) {
				gcCount++;
				gcMs += e.duration;
			}
		}).observe({ entryTypes: ['gc'] });
	} catch {}
	fs.mkdirSync(dir, { recursive: true });
	const file = path.join(dir, `${process.pid}-${threadId}.json`);
	const t0 = Date.now();
	const write = (how) => {
		const t = process.threadCpuUsage();
		const h = v8.getHeapStatistics();
		const rec = {
			pid: process.pid,
			ppid: process.ppid,
			threadId,
			how,
			argv: process.argv.slice(1),
			threadUserMs: Math.round(t.user / 1000),
			threadSysMs: Math.round(t.system / 1000),
			allocMB: Math.round(Number(h.total_allocated_bytes) / 1048576),
			gcCount,
			gcMs: Math.round(gcMs),
			wallMs: Date.now() - t0
		};
		if (isMainThread) {
			const r = process.resourceUsage();
			rec.procUserMs = Math.round(r.userCPUTime / 1000);
			rec.procSysMs = Math.round(r.systemCPUTime / 1000);
			rec.maxRssMB = Math.round(r.maxRSS / 1024);
			rec.majflt = r.majorPageFault;
		}
		try {
			fs.writeFileSync(file, JSON.stringify(rec));
		} catch {}
	};
	setInterval(() => write('snapshot'), 500).unref();
	process.on('exit', () => write('exit'));
}
