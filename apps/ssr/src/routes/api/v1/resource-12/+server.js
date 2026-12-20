/** @type {import('./$types').RequestHandler} */
export function GET({ url }) {
	return Response.json({ resource: 12, q: url.searchParams.get('q') });
}
