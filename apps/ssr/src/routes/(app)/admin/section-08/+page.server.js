/** @type {import('./$types').PageServerLoad} */
export function load({ params }) {
	return {
		rows: Array.from({ length: 10 }, (_, i) => ({ id: i, label: `row ${i}` }))
	};
}
