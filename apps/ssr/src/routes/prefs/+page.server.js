/** @type {import('./$types').PageServerLoad} */
export function load({ cookies, url }) {
	const visits = Number(cookies.get('visits') ?? 0) + 1;
	cookies.set('visits', String(visits), { path: '/', httpOnly: true, sameSite: 'lax' });
	const theme = url.searchParams.get('theme');
	if (theme === 'dark' || theme === 'light') {
		cookies.set('theme', theme, { path: '/', maxAge: 31536000, sameSite: 'lax', httpOnly: false });
	}
	return { visits, theme: theme ?? cookies.get('theme') ?? 'light', all: cookies.getAll().map((c) => c.name) };
}
