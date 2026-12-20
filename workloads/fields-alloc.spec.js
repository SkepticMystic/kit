// form-fields-context-once: bytes allocated per `form.fields...` expression, on the real form.svelte.js in kit's jsdom
// test environment with DEV off. Copied (untracked) into a worktree's remote-functions dir by run-fields.sh; prints a JSON line.
import v8 from 'node:v8';
import fs from 'node:fs';
import { expect, test, vi } from 'vitest';

vi.hoisted(() => { globalThis.__SVELTEKIT_HAS_UNIVERSAL_LOAD__ = false; globalThis.__SVELTEKIT_HAS_REROUTE__ = false; });
vi.mock('esm-env', () => ({ BROWSER: true, DEV: false }));
vi.mock(new URL('../client.js', import.meta.url).pathname, () => ({
	query_responses: {}, _goto: () => {}, set_nearest_error_page: () => {}, handle_error: () => {}, refreshAll: () => {}
}));
const { form } = await import('./form.svelte.js');

const alloc = () => v8.getHeapStatistics().total_allocated_bytes;
const N = Number(process.env.FIELDS_N ?? 200000), WARM = Number(process.env.FIELDS_WARM ?? 20000), RUNS = 5;

test('alloc', { timeout: 300000 }, () => {
	const remote = form('hash/myForm');
	remote.fields.name.set('Ada');
	const exprs = {
		'form.fields': () => remote.fields,
		'form.fields.name.value()': () => remote.fields.name.value(),
		"form.fields.name.as('text').name": () => remote.fields.name.as('text').name,
		'form.fields.name.issues()': () => remote.fields.name.issues()
	};
	const out = { bytes: {}, values: {} };
	for (const [k, f] of Object.entries(exprs)) {
		for (let i = 0; i < WARM; i++) f();
		const runs = [];
		for (let r = 0; r < RUNS; r++) {
			const a0 = alloc();
			for (let i = 0; i < N; i++) f();
			runs.push((alloc() - a0) / N);
		}
		runs.sort((a, b) => a - b);
		out.bytes[k] = { median: Math.round(runs[RUNS >> 1]), runs: runs.map(Math.round) };
	}
	// observable values (identity check)
	const f2 = form('hash/other');
	f2.fields.set({ name: 'x', items: [{ a: 1 }] });
	out.values = JSON.stringify({
		v: f2.fields.name.value(), all: f2.fields.value(), as: f2.fields.name.as('text'), items: f2.fields.items[0].a.value(),
		iss: f2.fields.name.issues(), touched: f2.fields.name.touched(), for: f2.for('k').fields.name.value()
	});
	fs.appendFileSync(process.env.FIELDS_OUT, 'FIELDS_RESULT ' + process.env.FIELDS_LABEL + ' ' + JSON.stringify(out) + '\n');
	expect(true).toBe(true);
});
