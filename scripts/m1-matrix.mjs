import { rows } from './m1-table.mjs';
const T = ['home', 'items', 'items-data', 'api-items', 'not-found', 'gen-member'];
const f = (x) => (x >= 0 ? '+' : '') + x.toFixed(0);
const g = (x) => (x >= 0 ? '+' : '') + x.toFixed(1);
const gm = (xs) => (Math.exp(xs.reduce((s, x) => s + Math.log(1 + x / 100), 0) / xs.length) - 1) * 100;
for (const mode of ['', '_nt']) {
	console.log(mode ? '\nTRACING OFF' : '\nTRACING ON');
	const aa = mode ? [rows('aa-nt-1').out, rows('aa-nt-2', true).out] : [rows('aa-1').out, rows('aa-2', true).out];
	console.log('A/A      '.padEnd(14) + T.map((t) => (f(aa[0][t].alloc_b) + '/' + f(aa[1][t].alloc_b)).padStart(16)).join(''));
	for (const v of ['telemetry', 'propagate', 'cookie', 'reserved', 'nodetype', 'sequence', 'prefix', 'skiprr', 'merged']) {
		const { out } = rows(`${v}${mode}-vs-base`);
		const all = Object.values(out);
		console.log(v.padEnd(14) + T.map((t) => (f(out[t].alloc_b) + ' ' + g(out[t].med) + '%').padStart(16)).join('') + `  geoCPU med ${g(gm(all.map((r) => r.med)))} paired ${g(gm(all.map((r) => r.paired)))}  geoAlloc ${g(gm(all.map((r) => r.alloc)))}`);
	}
	const { out } = rows(`skiprr${mode}-vs-prefix`);
	const all = Object.values(out);
	console.log('skiprr/prefix'.padEnd(14) + T.map((t) => (f(out[t].alloc_b) + ' ' + g(out[t].med) + '%').padStart(16)).join('') + `  geoCPU med ${g(gm(all.map((r) => r.med)))} paired ${g(gm(all.map((r) => r.paired)))}  geoAlloc ${g(gm(all.map((r) => r.alloc)))}`);
}
console.log('\ncols:', T.join(' | '), ' (alloc B Δ, mutator-median Δ%)');
