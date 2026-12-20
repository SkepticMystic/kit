// minimal DOM shim: get_link_info reads SVGAElement, document.baseURI, location.origin and the anchor's href/target/getAttribute/hasAttribute
class SVGAElement {}
export const globals = { SVGAElement, document: { baseURI: 'https://example.com/' }, location: { origin: 'https://example.com', hash: '' } };
const a = (href, attrs = {}, target = '') => ({ href, target, getAttribute: (n) => (n in attrs ? attrs[n] : null), hasAttribute: (n) => n in attrs });
export async function setup(mod) { return (el) => mod.get_link_info(el, '', false); }
export function cases() {
	const mode = process.env.WL_MODE;
	if (mode === 'norel') return [[a('https://example.com/about')]];
	if (mode === 'noopener') return [[a('https://example.com/about', { rel: 'noopener' })]];
	return [[a('https://example.com/about')], [a('https://example.com/about', { rel: '' })], [a('https://example.com/about', { rel: 'noopener' })], [a('https://example.com/about', { rel: 'external' })], [a('https://example.com/about', { rel: 'noopener external' })], [a('https://other.com/x')], [a('https://example.com/x', {}, '_blank')], [a('https://example.com/f', { download: '' })], [a('http://[bad')]];
}
