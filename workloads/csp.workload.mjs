export const globals = { __SVELTEKIT_DEV__: false };
// fn-pair workload: the Csp work one page does — construct, inline style, init script, both headers.
// Config chosen by env KIT_BENCH_CSP_WL: nonce | hash | reportonly | none
const e11 = {
	'default-src': ['self'], 'script-src': ['self', 'https://www.googletagmanager.com'], 'style-src': ['self', 'https://fonts.googleapis.com'],
	'img-src': ['self', 'data:', 'https:'], 'font-src': ['self', 'https://fonts.gstatic.com'], 'connect-src': ['self', 'https://*.sentry.io'],
	'form-action': ['self'], 'frame-ancestors': ['self'], 'base-uri': ['self'], 'object-src': ['none'], 'report-to': ['csp-endpoint']
};
const r16 = { ...e11, 'media-src': ['self'], 'worker-src': ['self', 'blob:'], 'manifest-src': ['self'], 'frame-src': ['https://www.youtube.com'], 'child-src': ['self'] };
const CFG = {
	none: { mode: 'auto', directives: {}, reportOnly: {} },
	nonce: { mode: 'nonce', directives: e11, reportOnly: {} },
	hash: { mode: 'hash', directives: e11, reportOnly: {} },
	reportonly: { mode: 'nonce', directives: {}, reportOnly: r16 }
};
const name = process.env.KIT_BENCH_CSP_WL ?? 'nonce';
export async function setup(mod) {
	const { Csp } = mod;
	const config = CFG[name];
	return async function page() {
		const csp = new Csp(config, { prerender: false });
		let uses_nonce = csp.script_needs_nonce || csp.style_needs_nonce;
		const n = uses_nonce ? csp.nonce : '';
		await csp.add_style('body{margin:0}');
		await csp.add_script('document.x=1');
		const h1 = csp.csp_provider.get_header();
		const h2 = csp.report_only_provider.get_header();
		return `${h1}||${h2}`.split(n || '\u0000').join('NONCE');
	};
}
export function cases() { return [[]]; }
