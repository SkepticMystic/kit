// fresh process per sample. node [--import tsflag] drive-lazyts.mjs import|preview   (cwd = app). env CC=<compile cache dir>
import { enableCompileCache } from 'node:module'; import v8 from 'node:v8'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
if (process.env.CC) enableCompileCache(process.env.CC);
const app = process.cwd(); const what = process.argv[2];
const url = (p) => pathToFileURL(fs.realpathSync(path.join(app, p))).href;
const alloc = () => v8.getHeapStatistics().total_allocated_bytes;
let a0, c0, a1, c1;
if (what === 'import') {
	a0 = alloc(); c0 = process.cpuUsage();
	await import(url('node_modules/@sveltejs/kit/src/exports/vite/index.js'));
	a1 = alloc(); c1 = process.cpuUsage(c0);
} else {
	const { preview } = await import(url('node_modules/vite/dist/node/index.js'));
	a0 = alloc(); c0 = process.cpuUsage();
	const s = await preview({ root: app, logLevel: 'silent', preview: { port: 0, host: '127.0.0.1' } });
	await s.close();
	a1 = alloc(); c1 = process.cpuUsage(c0);
}
console.log(JSON.stringify({ what, alloc: a1 - a0, cpu_us: c1.user + c1.system, ts_loaded: globalThis.__ts_loaded ?? null }));
