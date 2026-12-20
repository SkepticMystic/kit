import fs from 'node:fs';
import { rows } from './m1-table.mjs';
const f = (x, d = 2) => (x >= 0 ? '+' : '') + x.toFixed(d);
const types = Object.keys(rows('aa-1').out);
const aa = { on: [rows('aa-1').out, rows('aa-2', true).out], nt: [rows('aa-nt-1').out, rows('aa-nt-2', true).out] };
const gm = (xs) => (Math.exp(xs.reduce((s, x) => s + Math.log(1 + x / 100), 0) / xs.length) - 1) * 100;
let md = '';
const P = (s = '') => { md += s + '\n'; console.log(s); };
for (const mode of ['on', 'nt']) {
	P(`\n## tracing ${mode === 'on' ? 'ON (fixture default, no-op tracer)' : 'OFF'}`);
	const A = aa[mode];
	P('A/A (base2 vs base, 2 orders): per type alloc B/req, alloc %, mutator-median %');
	P('| type | A/A alloc B | A/A alloc % (run1, run2) | A/A mut. median % (run1, run2) |\n|---|--:|---|---|');
	for (const t of types) P(`| ${t} | ${A[0][t].alloc_b.toFixed(0)}, ${A[1][t].alloc_b.toFixed(0)} | ${f(A[0][t].alloc)}, ${f(A[1][t].alloc)} | ${f(A[0][t].med)}, ${f(A[1][t].med)} |`);
	const aag = A.map((o) => [gm(types.map((t) => o[t].alloc)), gm(types.map((t) => o[t].med)), gm(types.map((t) => o[t].paired))]);
	P(`A/A geomean alloc ${f(aag[0][0])}/${f(aag[1][0])}  med ${f(aag[0][1])}/${f(aag[1][1])}  paired ${f(aag[0][2])}/${f(aag[1][2])}`);
	const names = mode === 'on' ? ['telemetry', 'propagate', 'cookie', 'reserved', 'nodetype', 'sequence', 'prefix', 'skiprr', 'merged'] : ['telemetry_nt', 'propagate_nt', 'cookie_nt', 'reserved_nt', 'nodetype_nt', 'sequence_nt', 'prefix_nt', 'skiprr_nt', 'merged_nt'];
	const files = names.map((n) => `${n}-vs-base`).concat([mode === 'on' ? 'skiprr-vs-prefix' : 'skiprr_nt-vs-prefix']);
	for (const n of files) {
		const { j, out } = rows(n);
		const same = types.every((t) => out[t].resp === 'same');
		P(`\n### ${n}: ${j.A}->${j.B}; responses identical ${same}; geomean alloc ${f(gm(types.map((t) => out[t].alloc)))}%  mut-median ${f(gm(types.map((t) => out[t].med)))}%  paired ${f(gm(types.map((t) => out[t].paired)))}%`);
		P('| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |\n|---|--:|--:|--:|--:|---|');
		for (const t of types) {
			const r = out[t], lo = Math.min(A[0][t].alloc, A[1][t].alloc), hi = Math.max(A[0][t].alloc, A[1][t].alloc);
			P(`| ${t} | ${r.alloc_b.toFixed(0)} | ${f(r.alloc)} | ${f(r.med)} | ${f(r.paired)} | ${r.alloc < lo - 0.0 && r.alloc < Math.min(lo, -Math.abs(hi)) ? 'below' : r.alloc > hi && r.alloc > Math.abs(lo) ? 'above' : 'within'} |`);
		}
	}
}
fs.writeFileSync('out/m1-analysis.md', md);
