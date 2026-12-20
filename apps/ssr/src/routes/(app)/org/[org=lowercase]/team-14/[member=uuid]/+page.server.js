/** @type {import('./$types').PageServerLoad} */
export function load({ params }) {
	return {
		rows: Array.from({ length: 20 }, (_, i) => ({ id: i, label: `row ${i}` })),
		member: { id: params.member, team: 14 }
	};
}
