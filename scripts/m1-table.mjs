// Aggregate ssr-pair JSONs into markdown. usage: node scripts/m1-table.mjs <name>...   (files in out/ssr-pair/<name>.json)
import fs from 'node:fs';
const load = (n) => JSON.parse(fs.readFileSync(`out/ssr-pair/${n}.json`, 'utf8'));
const pct = (r) => (r - 1) * 100;
const f = (x, d = 2) => (x >= 0 ? '+' : '') + x.toFixed(d) + '%';
export function rows(name, invert = false) {
	const j = load(name);
	const out = {};
	for (const r of j.rows) {
		let a = r.alloc.ratio, m = r.median.ratio, p = r.paired.median, mn = r.min.ratio;
		const A = r.alloc[j.A], B = r.alloc[j.B];
		let d = B - A;
		if (invert) { a = 1 / a; m = 1 / m; p = 1 / p; mn = 1 / mn; d = -d; }
		out[r.type] = { alloc_b: d, alloc: pct(a), med: pct(m), paired: pct(p), min: pct(mn), resp: r.resp, A, B };
	}
	return { j, out };
}
if (process.argv[1].endsWith('m1-table.mjs')) {
	for (const n of process.argv.slice(2)) {
		const { j, out } = rows(n);
		console.log(`### ${n}  (${j.A} -> ${j.B})  summary: alloc ${f(pct(j.summary.alloc))} med ${f(pct(j.summary.median))} paired ${f(pct(j.summary.paired))}`);
		console.log('| type | resp | alloc B/req Δ | alloc Δ% | mutator median Δ% | paired median Δ% |\n|---|---|--:|--:|--:|--:|');
		for (const [t, r] of Object.entries(out)) console.log(`| ${t} | ${r.resp} | ${r.alloc_b.toFixed(0)} | ${f(r.alloc)} | ${f(r.med)} | ${f(r.paired)} |`);
	}
}
