/** @type {import('./$types').RequestHandler} */
export function GET({ url }) {
	return Response.json({ resource: 22, q: url.searchParams.get('q') });
}
