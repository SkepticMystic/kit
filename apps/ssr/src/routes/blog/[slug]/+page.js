import { error } from '@sveltejs/kit';

/** @type {import('./$types').PageLoad} */
export async function load({ params, fetch }) {
	const res = await fetch(`/api/posts/${params.slug}`);
	if (!res.ok) error(res.status, 'Post not found');
	return { post: await res.json() };
}
