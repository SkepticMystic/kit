/** @type {import('./$types').LayoutServerLoad} */
export function load({ params }) {
	return { org: { slug: params.org, name: params.org.toUpperCase(), plan: 'pro' } };
}
