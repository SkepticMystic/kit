import { rows } from './m1-table.mjs';
const f = (x) => (x >= 0 ? '+' : '') + x.toFixed(2);
// rr2-*: A=variant, B=base (slot order reversed) -> invert to get variant vs base; rr2-aa-on is base2 (A) vs base (B) -> inverted = base vs base2
for (const n of ['rr2-aa-on', 'rr2-sequence', 'rr2-merged', 'rr2-sequence_nt', 'rr2-merged_nt']) {
	const { out } = rows(n, true);
	console.log(n, '(variant vs base)');
	for (const [t, r] of Object.entries(out)) console.log('  ', t.padEnd(12), String(r.alloc_b.toFixed(0)).padStart(7), (f(r.alloc) + '%').padStart(8), 'mut-med', f(r.med).padStart(6), 'paired', f(r.paired).padStart(6), r.resp);
}
