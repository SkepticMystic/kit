import { get_post } from '#lib/server/data.js';

/** @type {import('./$types').RequestHandler} */
export function GET({ params, setHeaders }) {
	setHeaders({ 'cache-control': 'public, max-age=60' });
	return Response.json(get_post(params.slug));
}
