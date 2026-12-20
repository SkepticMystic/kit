import { list_items } from '#lib/server/data.js';

/** @type {import('./$types').PageServerLoad} */
export function load({ url }) {
	const status = url.searchParams.get('status');
	const items = list_items(200);
	return {
		items: status ? items.filter((i) => i.status === status) : items,
		total: items.length,
		generated: new Date(Date.UTC(2026, 5, 1))
	};
}
