// node --import instr.mjs drive-crawl.mjs <pages dir>   (cwd = app). 5 rounds x 40 crawls of each prerendered page; one window per round.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const B = globalThis.__bench; const app = process.cwd();
const kit = fs.realpathSync(path.join(app, 'node_modules/@sveltejs/kit')) + '/src';
const { crawl } = await import(pathToFileURL(path.join(kit, 'core/postbuild/crawl.js')).href);
const pages = fs.readdirSync(process.argv[2]).sort().map((f) => [f, fs.readFileSync(path.join(process.argv[2], f), 'utf8')]);
for (let r = 0; r < 5; r++) {
	for (const [f, html] of pages) {
		await B.win('crawl.' + f, () => { for (let i = 0; i < 40; i++) crawl(html, '/' + f.replace('.html', '')); }, { r, bytes: html.length, comments: html.split('<!--').length - 1 });
	}
}
