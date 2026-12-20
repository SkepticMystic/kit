const U = '/users/0b7e3a9c-5d1f-4e2a-9c3b-7d8e9f0a1b2c';
export async function setup(mod) { return (p) => { try { return mod.decode_pathname(p); } catch (e) { return 'ERR ' + e.name; } }; }
export function cases() {
	if (process.env.WL_ID) return [[process.env.WL_ID]];
	const all = ['/', '/settings/profile', U, '/caf%C3%A9/a%20b', '/a%2Fb', '/100%25/%2525', '/bad%', '/bad%E0%A4%A', '/%25', '/ü/\ud800x', '/a b', '/%7e/%7E'];
	if (process.env.WL_MODE === 'static') return ['/', '/settings/profile', U].map((p) => [p]);
	return all.map((p) => [p]);
}
