// fn-pair workload: resolve_route(id, params) — static ids, ids with groups, ids with params
export function cases() {
	return [
		['/about'], ['/settings/profile'], ['/'], ['/(app)/admin'], ['/(app)/settings/billing'], ['/(marketing)'],
		['/blog/[slug]', { slug: 'hello' }], ['/org/[org=lowercase]/[team]/[member=uuid]', { org: 'acme', team: 't', member: 'abc' }],
		['/guides/[...path]', { path: 'a/b/c' }], ['/reports/[[year=numeric]]', {}], ['/a/[x+5b]/c', {}], ['/about?x=1#h'], ['/trailing/'], ['//double']
	];
}
