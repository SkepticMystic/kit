import { rows } from './m1-table.mjs';
const f = (x) => (x >= 0 ? '+' : '') + x.toFixed(2);
for (const n of ['rr-aa-nt', 'rr-telemetry_nt', 'rr-sequence_nt', 'rr-merged_nt', 'rr-aa-on', 'rr-sequence', 'rr-merged']) {
	const { out } = rows(n);
	console.log(n);
	for (const [t, r] of Object.entries(out)) console.log('  ', t.padEnd(12), String(r.alloc_b.toFixed(0)).padStart(7), (f(r.alloc) + '%').padStart(8), 'mut-med', f(r.med).padStart(6), 'paired', f(r.paired).padStart(6), r.resp);
}
