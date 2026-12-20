/** @type {import('./$types').LayoutServerLoad} */
export function load({ locals }) {
	return { section: 'app', permissions: locals.user?.roles ?? [] };
}
