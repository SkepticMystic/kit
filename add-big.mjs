// 3 large prerendered pages (many {#each}/{#if} blocks => many <!--[--> comments) for the crawl measurement
import fs from 'node:fs'; import path from 'node:path';
const src = path.join(process.argv[2], 'src');
fs.writeFileSync(`${src}/lib/components/Row.svelte`, `<script>\n\tlet { row } = $props();\n</script>\n\n<li class="row" id="r{row.id}">{#if row.hot}<b>{row.label}</b>{:else}{row.label}{/if}{#each row.tags as t}<i>{t}</i>{/each} <a href="#r{row.id}">more</a></li>\n`);
fs.appendFileSync(`${src}/lib/index.js`, `export { default as Row } from './components/Row.svelte';\n`);
for (let p = 0; p < 3; p++) {
	const d = `${src}/routes/big-${p}`; fs.mkdirSync(d, { recursive: true });
	fs.writeFileSync(`${d}/+page.js`, `export const prerender = true;\nexport function load() {\n\treturn { rows: Array.from({ length: ${400 + p * 100} }, (_, i) => ({ id: i, label: 'row ' + i, hot: i % 3 === 0, tags: ['a', 'b'].slice(0, i % 3) })) };\n}\n`);
	fs.writeFileSync(`${d}/+page.svelte`, `<script>\n\timport { Row } from '#lib';\n\tlet { data } = $props();\n</script>\n\n<h1>Big ${p}</h1>\n<ul>\n\t{#each data.rows as row (row.id)}<Row {row} />{/each}\n</ul>\n`);
}
