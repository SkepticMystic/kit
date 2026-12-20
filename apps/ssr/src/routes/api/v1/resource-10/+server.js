/** @type {import('./$types').RequestHandler} */
export function GET({ url }) {
	return Response.json({ resource: 10, q: url.searchParams.get('q') });
}
