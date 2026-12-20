/** @type {import('./$types').RequestHandler} */
export function GET({ url }) {
	return Response.json({ resource: 13, q: url.searchParams.get('q') });
}
