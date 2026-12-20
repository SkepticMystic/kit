/** @type {import('./$types').RequestHandler} */
export function GET({ url }) {
	return Response.json({ resource: 5, q: url.searchParams.get('q') });
}
