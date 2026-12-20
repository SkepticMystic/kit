/** @type {import('./$types').RequestHandler} */
export function GET({ url }) {
	return Response.json({ resource: 11, q: url.searchParams.get('q') });
}
