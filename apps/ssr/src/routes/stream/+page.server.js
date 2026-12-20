import { slow_items } from '#lib/server/data.js';

/** @type {import('./$types').PageServerLoad} */
export function load() {
	return {
		eager: slow_items(10),
		// still pending when the page has rendered (resolves on the next event-loop turn), so it is
		// streamed as a separate chunk after the HTML
		lazy: new Promise((resolve) => setImmediate(() => resolve(slow_items(40))))
	};
}
