// node hashtree.mjs <out.txt> -> sha1 of every file under app/.svelte-kit and app/node_modules/$app; prints combined digest
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const app = process.cwd(); const files = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files.push(p); } };
for (const d of ['.svelte-kit', 'node_modules/$app']) if (fs.existsSync(d)) walk(path.join(app, d));
files.sort();
const lines = files.map((f) => path.relative(app, f) + ' ' + crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex'));
if (process.argv[2]) fs.writeFileSync(process.argv[2], lines.join('\n') + '\n');
console.log(crypto.createHash('sha1').update(lines.join('\n')).digest('hex'), lines.length);
