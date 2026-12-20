export function cases() {
	if (process.env.WL_ID) return [[process.env.WL_ID, process.env.WL_ID.includes('[') ? { slug: 'hello' } : undefined]];
	return [['/about'], ['/settings/profile'], ['/(app)/admin'], ['/(app)/settings/billing'], ['/blog/[slug]', { slug: 'hello' }],
		['/'], ['/(a)'], ['/(a)/(b)'], ['/a/'], ['/(g)/x/'], ['/a//b'], ['/a?x=1#h'], ['/a/(g)?x'], ['about'], ['/(a)b'], ['/x/(a)b/c'], ['/(a)/(b)/c/(d)'], ['/[[opt]]/x', {}], ['/[...rest]', { rest: 'a/b' }], ['/a[x+5b]', {}]]
		.map(([id, p]) => { return [id, p]; });
}
export async function setup(mod) { return (id, p) => { try { return mod.resolve_route(id, p); } catch (e) { return 'ERR ' + e.message; } }; }
