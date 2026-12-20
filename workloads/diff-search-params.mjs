const u = (s) => new URL('https://example.com/p' + s);
export async function setup(mod) { return (a, b) => { const r = mod.diff_search_params(a, b); return [...r]; }; }
export function cases() {
	const m = process.env.WL_MODE;
	if (m === 'none') return [[u(''), u('')]];
	if (m === 'same') return [[u('?tab=1&q=x'), u('?tab=1&q=x')]];
	if (m === 'diff') return [[u('?tab=1&q=x'), u('?tab=2&q=x')]];
	return [[u(''), u('')], [u('?tab=1&q=x'), u('?tab=1&q=x')], [u('?tab=1&q=x'), u('?tab=2&q=x')], [undefined, u('?a=1')], [u('?a=1&a=2'), u('?a=2&a=1')], [u('?a=1&a=2'), u('?a=1&a=2')], [u('?a'), u('?a=')], [u('?a=1'), u('')], [u(''), u('?a=1')], [u('?a=1&b=2'), u('?b=2&a=1')], [u('?a=%20'), u('?a=+')], [u('?a=1#x'), u('?a=1#y')]];
}
