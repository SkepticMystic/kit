/** @type {import('./$types').RequestHandler} */
export function GET({ url }) {
	return Response.json({ resource: 18, q: url.searchParams.get('q') });
}
