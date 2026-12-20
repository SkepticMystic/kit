// builds a standalone module from a checkout's client.js: just `diff_search_params`, exported, unmodified
import fs from 'node:fs';
const [src, out] = process.argv.slice(2);
const s = fs.readFileSync(src, 'utf8');
const i = s.indexOf('function diff_search_params(');
const j = s.indexOf('\n}\n', i) + 3;
fs.writeFileSync(out, 'export ' + s.slice(i, j));
