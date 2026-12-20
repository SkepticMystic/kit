// Enlarge the bench fixture: +165 components (lib/components/Widget###.svelte), imported by pages; a few .ts route modules.
import fs from 'node:fs'; import path from 'node:path';
const app = process.argv[2]; const src = path.join(app,'src');
const N=165; const names=[];
for (let i=0;i<N;i++){const n='Widget'+String(i).padStart(3,'0'); names.push(n);
 fs.writeFileSync(`${src}/lib/components/${n}.svelte`,`<script>\n\t/** @type {{ label: string, value?: number }} */\n\tlet { label, value = ${i} } = $props();\n\tlet n = $state(value);\n</script>\n\n<div class="w${i}"><span>{label}</span> <button onclick={() => n++}>{n}</button></div>\n\n<style>\n\t.w${i} { padding: ${i%7}px; color: #${(i*2654435).toString(16).slice(0,6).padStart(6,'0')}; }\n</style>\n`);}
let idx=fs.readFileSync(`${src}/lib/index.js`,'utf8');
for (const n of names) idx+=`export { default as ${n} } from './components/${n}.svelte';\n`;
fs.writeFileSync(`${src}/lib/index.js`,idx);
// make pages use widgets
const pages=[]; (function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name); if(e.isDirectory())walk(p); else if(e.name==='+page.svelte'&&d!==path.join(src,'routes')) pages.push(p);}})(path.join(src,'routes'));
pages.sort(); let k=0;
for (const p of pages){ let t=fs.readFileSync(p,'utf8'); const a=names[k++%N], b=names[k++%N];
 if(/import \{ Card \} from '#lib';/.test(t)) t=t.replace("import { Card } from '#lib';",`import { Card, ${a}, ${b} } from '#lib';`).replace('</Card>',`\t<${a} label="a" />\n\t<${b} label="b" />\n</Card>`); fs.writeFileSync(p,t);}
// a few TS route modules (exercise the TS parse in write_types)
for (let i=0;i<6;i++){const d=`${src}/routes/ts-${i}`; fs.mkdirSync(d,{recursive:true});
 fs.writeFileSync(`${d}/+page.server.ts`,`import type { PageServerLoad } from './$types';\nexport const load: PageServerLoad = async () => ({ n: ${i} });\n`);
 fs.writeFileSync(`${d}/+page.svelte`,`<script lang="ts">\n\timport { ${names[200%N+i]} } from '#lib';\n\tlet { data } = $props();\n</script>\n<${names[200%N+i]} label={'ts ' + data.n} />\n`);}
console.log('pages touched',pages.length);
