/** @type {import('./$types').PageServerLoad} */
export function load({ params }) {
	return {
		rows: Array.from({ length: 5 }, (_, i) => ({ id: i, label: `row ${i}` })),
		segments: params.path.split('/')
	};
}
