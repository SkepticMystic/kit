#!/usr/bin/env node
// dev-req: the SSR fixture under a programmatic Vite dev server (createServer) with one variant's
// kit; after warmup, N HTTP requests per request type; V8 bytes allocated (and main-thread CPU)
// per request *in the server process*.
//
//   node tools/dev-req.mjs <variant> [--repo PATH] [--n 200] [--reps 2] [--warmup 30]
//                          [--filter RE] [--prof] [--tag NAME]
//   <variant>: a name; the kit repo comes from out/ssr-builds/<variant>/meta.json unless --repo.
//   Run it twice for the same variant to see run-to-run spread (alloc is deterministic to ~1%).
//
// The dev server runs in a child process (`node --single-threaded`, cwd = a temp copy of the app
// wired to the variant's kit, see build-ssr.mjs); this parent sends the HTTP requests with fetch
// and asks the child over IPC for its total_allocated_bytes / process.threadCpuUsage() before and
// after each window of N back-to-back requests. So the numbers include Node's HTTP server, Vite's
// connect middlewares, kit's dev middleware, Vite's module runner and kit's runtime, but not the
// client. CPU is the child's main-thread CPU (scheduler-tick granular: fine over N requests;
// unpaired, so it moves with machine load — alloc is the number to compare).
// --prof: CPU profile of the child over the measured windows, attributed with ssr-attr.mjs
// (kit share of the dev server's time); out/dev-req/<variant>[-tag].cpuprofile.
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { fork } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { suite } from './ssr-requests.mjs';
import { BUILDS, HERE, WORK, make_app, parse_args, reexec } from './ssr-lib.mjs';

const argv = process.argv.slice(2);

if (argv[0] === '--child') {
	// ---- child: the dev server
	const work_app = argv[1];
	const prof = argv.includes('--prof');
	const vite = await import(pathToFileURL(path.join(fs.realpathSync(path.join(work_app, 'node_modules/vite')), 'dist/node/index.js')).href);
	const server = await vite.createServer({
		root: work_app,
		configFile: path.join(work_app, 'vite.config.js'),
		logLevel: 'warn',
		clearScreen: false,
		server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, watch: null }
	});
	await server.listen();
	const port = /** @type {any} */ (server.httpServer.address()).port;
	let session = null;
	if (prof) {
		const inspector = await import('node:inspector/promises');
		session = new inspector.Session();
		session.connect();
		await session.post('Profiler.enable');
		await session.post('Profiler.setSamplingInterval', { interval: 100 });
	}
	process.on('message', async (m) => {
		if (m.cmd === 'mark') {
			const u = process.threadCpuUsage();
			process.send({ alloc: v8.getHeapStatistics().total_allocated_bytes, cpu_ms: (u.user + u.system) / 1000 });
		} else if (m.cmd === 'prof-start') {
			await session.post('Profiler.start');
			process.send({ ok: true });
		} else if (m.cmd === 'prof-stop') {
			const { profile } = await session.post('Profiler.stop');
			fs.writeFileSync(m.file, JSON.stringify(profile));
			process.send({ ok: true });
		} else if (m.cmd === 'close') {
			await server.close();
			process.exit(0);
		}
	});
	process.send({ port });
} else {
	// ---- parent
	const { pos, opts } = parse_args(argv, ['prof', 'help']);
	reexec({ lock: true });
	const [variant] = pos;
	if (!variant || opts.help) {
		console.error('usage: node tools/dev-req.mjs <variant> [--repo PATH] [--n 200] [--reps 2] [--warmup 30] [--filter RE] [--prof] [--tag NAME]');
		process.exit(2);
	}
	let repo = /** @type {string} */ (opts.repo ?? '');
	if (!repo) {
		const meta_file = path.join(BUILDS, variant, 'meta.json');
		if (!fs.existsSync(meta_file)) throw new Error(`no --repo and no ${meta_file}`);
		repo = JSON.parse(fs.readFileSync(meta_file, 'utf8')).repo;
	}
	const cfg = { n: Number(opts.n ?? 200), reps: Number(opts.reps ?? 2), warmup: Number(opts.warmup ?? 30), prof: !!opts.prof };
	const tag = opts.tag ? `-${opts.tag}` : '';
	const work_app = path.join(WORK, `dev-${variant}`, 'app');
	make_app(work_app, path.resolve(repo));

	const child = fork(new URL(import.meta.url).pathname, ['--child', work_app, ...(cfg.prof ? ['--prof'] : [])], {
		cwd: work_app,
		execArgv: ['--single-threaded'],
		stdio: ['ignore', 'pipe', 'inherit', 'ipc']
	});
	// the dev server logs every non-2xx request ("404 GET /x"): expected for not-found, action-enh; drop
	let quiet_buf = '';
	child.stdout.on('data', (b) => {
		const lines = (quiet_buf + b).split('\n');
		quiet_buf = lines.pop();
		for (const l of lines) if (!/^\d{3} (GET|POST|HEAD|PUT|PATCH|DELETE) \//.test(l)) console.log(l);
	});
	let closing = false;
	child.on('exit', (code) => {
		if (!closing) {
			console.error(`dev server child exited unexpectedly (${code})`);
			process.exit(1);
		}
	});
	const ask = (msg) => new Promise((res) => (child.once('message', res), child.send(msg)));
	const { port } = await new Promise((res) => child.once('message', res));
	const base_url = `http://127.0.0.1:${port}`;
	console.log(`dev-req ${variant}: kit from ${repo}, vite dev on ${base_url}, n=${cfg.n} x ${cfg.reps} windows per type, node ${process.version}`);

	// the suite, minus what dev can't serve like production (remote-query ids are the same: path-relative hash)
	const defs = suite({}).filter((d) => !opts.filter || new RegExp(/** @type {string} */ (opts.filter)).test(d.name));
	const send = async (d) => {
		const req = d.make();
		const u = new URL(req.url);
		const headers = new Headers(req.headers);
		if (headers.has('origin')) headers.set('origin', base_url);
		const res = await fetch(base_url + u.pathname + u.search, {
			method: req.method,
			headers,
			body: req.method === 'GET' ? undefined : await req.text(),
			redirect: 'manual'
		});
		const body = await res.arrayBuffer();
		return { status: res.status, bytes: body.byteLength };
	};
	const statuses = {};
	// dev registers a remote module only once something imported it: render the page that does first
	if (defs.some((d) => d.name === 'remote-query') && !defs.some((d) => d.name === 'remote-ssr')) await send(suite({}).find((d) => d.name === 'remote-ssr'));
	for (const d of defs) for (let i = 0; i < cfg.warmup; i++) statuses[d.name] = await send(d);
	// a second warmup pass, interleaved, so lazily compiled modules of every type are in
	for (let i = 0; i < 5; i++) for (const d of defs) await send(d);

	const prof_file = path.join(HERE, 'out/dev-req', `${variant}${tag}.cpuprofile`);
	fs.mkdirSync(path.dirname(prof_file), { recursive: true });
	if (cfg.prof) await ask({ cmd: 'prof-start' });
	const rows = [];
	for (const d of defs) {
		const alloc = [], cpu = [];
		for (let rep = 0; rep < cfg.reps; rep++) {
			const m0 = await ask({ cmd: 'mark' });
			for (let i = 0; i < cfg.n; i++) await send(d);
			const m1 = await ask({ cmd: 'mark' });
			alloc.push((m1.alloc - m0.alloc) / cfg.n);
			cpu.push((m1.cpu_ms - m0.cpu_ms) / cfg.n);
		}
		const am = alloc.reduce((a, b) => a + b, 0) / alloc.length;
		const row = { type: d.name, status: statuses[d.name].status, bytes: statuses[d.name].bytes, alloc_bytes: am, alloc_windows: alloc, alloc_spread: (Math.max(...alloc) - Math.min(...alloc)) / am, cpu_ms: Math.min(...cpu), cpu_windows: cpu };
		rows.push(row);
		console.log(`${d.name.padEnd(13)} ${String(row.status).padStart(3)} alloc ${(am / 1024).toFixed(1).padStart(8)} KB/req (windows ${alloc.map((a) => (a / 1024).toFixed(1)).join(' / ')})  cpu ${row.cpu_ms.toFixed(3)} ms/req (min of ${cpu.map((c) => c.toFixed(3)).join(' / ')})`);
	}
	let kit_share = null;
	if (cfg.prof) {
		await ask({ cmd: 'prof-stop', file: prof_file });
		const { attribute, summarize } = await import('./ssr-attr.mjs');
		const a = attribute({ kind: 'cpu', profile: JSON.parse(fs.readFileSync(prof_file, 'utf8')) });
		kit_share = Object.fromEntries([...a.owners].map(([k, w]) => [k, w / a.total]));
		console.log(`\n--- dev server CPU profile over the measured windows (${path.relative(HERE, prof_file)}):`);
		console.log(summarize(a, { top: 15 }));
	}
	closing = true;
	child.send({ cmd: 'close' });
	await new Promise((r) => child.once('exit', r));
	const out = path.join(HERE, 'out/dev-req', `${variant}${tag}.json`);
	fs.writeFileSync(out, JSON.stringify({ variant, repo, cfg, node: process.version, rows, kit_share }, null, '\t') + '\n');
	console.log(`wrote ${path.relative(process.cwd(), out)}`);
	fs.rmSync(path.dirname(work_app), { recursive: true, force: true });
}
