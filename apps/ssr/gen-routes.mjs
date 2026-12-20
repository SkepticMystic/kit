#!/usr/bin/env node
// Generates ~150 sibling routes under src/routes/(app), (marketing) and api/v1 so that route
// matching and the manifest have realistic breadth (the real workload app has 400 route files).
// Deterministic; re-run after editing. Removes and rewrites only the generated directories.
import fs from 'node:fs';
import path from 'node:path';

const R = path.join(import.meta.dirname, 'src/routes');
const pad = (i) => String(i).padStart(2, '0');
const w = (rel, text) => {
	const f = path.join(R, rel);
	fs.mkdirSync(path.dirname(f), { recursive: true });
	fs.writeFileSync(f, text);
};
for (const d of ['(app)', '(marketing)', 'api/v1']) fs.rmSync(path.join(R, d), { recursive: true, force: true });

const page = (title, extra = '') => `<script>
	import { Card } from '#lib';

	let { data, params } = $props();
</script>

<svelte:head>
	<title>${title}</title>
</svelte:head>

<h1>${title}</h1>
<Card title="${title}" subtitle={JSON.stringify(params)}>
	<ul>
		{#each data.rows ?? [] as row (row.id)}<li>{row.label}</li>{/each}
	</ul>
</Card>
${extra}`;

const rows_load = (n, extra = '') => `/** @type {import('./$types').PageServerLoad} */
export function load({ params }) {
	return {
		rows: Array.from({ length: ${n} }, (_, i) => ({ id: i, label: \`row \${i}\` }))${extra ? ',\n\t\t' + extra : ''}
	};
}
`;

let count = 0;

// (marketing): 25 static pages and a rest-param catch-all
w('(marketing)/+layout.svelte', `<script>\n\tlet { children } = $props();\n</script>\n\n<div class="marketing">{@render children()}</div>\n`);
for (let i = 0; i < 25; i++, count++) w(`(marketing)/landing-${pad(i)}/+page.svelte`, page(`Landing ${i}`));
w('(marketing)/guides/[...path]/+page.server.js', rows_load(5, 'segments: params.path.split(\'/\')'));
w('(marketing)/guides/[...path]/+page.svelte', page('Guide', '<p>{data.segments.join(\' / \')}</p>\n'));
count++;

// (app): group layout with a server load, 40 admin sections (every 4th with a server load)
w('(app)/+layout.server.js', `/** @type {import('./$types').LayoutServerLoad} */\nexport function load({ locals }) {\n\treturn { section: 'app', permissions: locals.user?.roles ?? [] };\n}\n`);
w('(app)/+layout.svelte', `<script>\n\tlet { data, children } = $props();\n</script>\n\n<div class="app" data-perms={data.permissions.join(' ')}>{@render children()}</div>\n`);
for (let i = 0; i < 40; i++, count++) {
	w(`(app)/admin/section-${pad(i)}/+page.svelte`, page(`Admin section ${i}`));
	if (i % 4 === 0) w(`(app)/admin/section-${pad(i)}/+page.server.js`, rows_load(10));
}

// (app)/org/[org=lowercase]: layout load, 20 teams, each with a [member=uuid] page
w('(app)/org/[org=lowercase]/+layout.server.js', `/** @type {import('./$types').LayoutServerLoad} */\nexport function load({ params }) {\n\treturn { org: { slug: params.org, name: params.org.toUpperCase(), plan: 'pro' } };\n}\n`);
for (let i = 0; i < 20; i++) {
	w(`(app)/org/[org=lowercase]/team-${pad(i)}/+page.svelte`, page(`Team ${i}`));
	count++;
	w(`(app)/org/[org=lowercase]/team-${pad(i)}/[member=uuid]/+page.server.js`, rows_load(20, `member: { id: params.member, team: ${i} }`));
	w(`(app)/org/[org=lowercase]/team-${pad(i)}/[member=uuid]/+page.svelte`, page(`Team ${i} member`, '<p>{data.org.name} / {data.member.id}</p>\n'));
	count++;
}

// (app)/reports: 20 routes with an optional numeric param
for (let i = 0; i < 20; i++, count++) w(`(app)/reports/r${pad(i)}/[[year=numeric]]/+page.svelte`, page(`Report ${i}`));

// api/v1: 25 JSON endpoints
for (let i = 0; i < 25; i++, count++) {
	w(`api/v1/resource-${pad(i)}/+server.js`, `/** @type {import('./$types').RequestHandler} */\nexport function GET({ url }) {\n\treturn Response.json({ resource: ${i}, q: url.searchParams.get('q') });\n}\n`);
}
console.log(`generated ${count} routes`);
