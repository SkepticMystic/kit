import { defineConfig } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';

/**
 * Minimal adapter: writes a `server` instance (`builder.generateServerInstance`) next to kit's server
 * output, so tools/ssr-*.mjs can `await server.init(...)` and call `server.respond(request)` in-process.
 * Static assets are not served (that is the adapter's job, not kit's respond path).
 * @type {import('@sveltejs/kit').Adapter}
 */
const bench_adapter = {
	name: 'kit-bench-adapter',
	async adapt(builder) {
		const dir = builder.getServerDirectory();
		builder.generateServerInstance(`${dir}/bench-server.js`);
	},
	supports: {
		read: () => true,
		instrumentation: () => true
	}
};

// Options mirror the real workload app where they change the per-request server path:
// async SSR + remote functions, tracing.server (no-op tracer), CSP with nonces (mode auto),
// Link-header preloads, inlined small stylesheets, root-absolute paths. `version.name` is fixed so
// that two builds of the same source give byte-identical responses.
export default defineConfig({
	logLevel: process.env.KIT_BENCH_VITE_LOG ?? 'warn',
	plugins: [
		sveltekit({
			adapter: bench_adapter,
			compilerOptions: { experimental: { async: true } },
			experimental: { remoteFunctions: true },
			tracing: { server: true },
			version: { name: 'bench' },
			output: { linkHeaderPreload: true },
			paths: { relative: false },
			inlineStyleThreshold: 2000,
			csp: {
				mode: 'auto',
				directives: {
					'form-action': ['self'],
					'frame-ancestors': ['self'],
					'base-uri': ['self'],
					'object-src': ['none'],
					'report-to': ['csp-endpoint']
				},
				reportOnly: {
					'default-src': ['self'],
					'script-src': ['self', 'https://www.googletagmanager.com'],
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:', 'https:'],
					'connect-src': ['self', 'https://*.sentry.io'],
					'report-to': ['csp-endpoint']
				}
			}
		})
	]
});
