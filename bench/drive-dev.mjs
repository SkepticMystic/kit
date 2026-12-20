// real vite dev server in-process: save files, wait for the watcher, report what sync redid. (cwd = app)
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const B = globalThis.__bench; const app = process.cwd();
const { createServer } = await import(pathToFileURL(fs.realpathSync(path.join(app, 'node_modules/vite/dist/node/index.js'))).href);
const server = await createServer({ root: app, logLevel: 'silent', server: { port: 0, host: '127.0.0.1' } });
await server.listen();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(3000);
const R = path.join(app, 'src/routes');
const evs = [
	['page.svelte', path.join(R, '(app)/admin/section-01/+page.svelte'), (t, i) => t + `\n<!-- d${i} -->\n`],
	['layout.svelte', path.join(R, '(app)/+layout.svelte'), (t, i) => t + `\n<!-- d${i} -->\n`],
	['page.js', path.join(R, 'blog/[slug]/+page.js'), (t, i) => t + `\n// d${i}\n`]
];
for (const [name, file, mutate] of evs) {
	const orig = fs.readFileSync(file, 'utf8');
	for (let i = 0; i < 3; i++) {
		await B.win('devsave.' + name, async () => { fs.writeFileSync(file, mutate(orig, i)); await sleep(1500); }, { i });
	}
	fs.writeFileSync(file, orig); await sleep(1500);
}
await B.win('devsave.idle', async () => { await sleep(1500); });
await server.close();
