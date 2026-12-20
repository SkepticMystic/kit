import { list_items } from '#lib/server/data.js';

/** @type {import('./$types').RequestHandler} */
export function GET({ url, locals }) {
	const limit = Number(url.searchParams.get('limit') ?? 50);
	return Response.json({ user: locals.user?.id ?? null, items: list_items(limit) });
}

/** @type {import('./$types').RequestHandler} */
export async function POST({ request }) {
	const body = await request.json();
	return Response.json({ ok: true, received: Object.keys(body).length }, { status: 201 });
}
