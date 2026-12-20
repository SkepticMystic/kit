import { rows } from './m1-table.mjs';
const f = (x) => (x >= 0 ? '+' : '') + x.toFixed(2);
const { j, out } = rows('full12-sequence');
console.log('full12-sequence base->sequence, tracing on, 17 types x 12 gens');
for (const [t, r] of Object.entries(out)) console.log('  ', t.padEnd(12), String(r.alloc_b.toFixed(0)).padStart(7), (f(r.alloc) + '%').padStart(8), 'mut-med', f(r.med).padStart(6), 'paired', f(r.paired).padStart(6), r.resp);
