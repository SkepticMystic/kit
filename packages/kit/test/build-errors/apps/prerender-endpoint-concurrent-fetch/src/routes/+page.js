export const prerender = true;

export async function load({ fetch }) {
	const [a, b] = await Promise.all([fetch('/a'), fetch('/b')]);
	return { a: await a.json(), b: await b.json() };
}
