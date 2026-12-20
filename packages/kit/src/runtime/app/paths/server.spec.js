import { expect, test, vi } from 'vitest';
import { with_request_store } from '@sveltejs/kit/internal/server';

vi.mock('./internal/server.js', () => ({
	base: '/base',
	assets: '/base',
	app_dir: '_app',
	relative: true
}));
vi.mock('../../server/internal.js', () => ({ manifest: {} }));

const { asset, resolve } = await import('./server.js');

/**
 * @param {string} pathname
 * @param {() => Promise<string[]>} fn
 */
function render(pathname, fn, fallback = false) {
	const store = /** @type {any} */ ({
		event: { url: new URL(pathname, 'http://localhost') },
		state: { prerendering: fallback ? { fallback: true } : undefined }
	});

	return with_request_store(store, fn);
}

test('relative paths follow the pathname of each request, also when requests interleave', async () => {
	const links = async () => {
		const first = resolve('about');
		await new Promise((fulfil) => setTimeout(fulfil));
		return [first, resolve('/blog/[slug]', { slug: 'hello' }), asset('favicon.png')];
	};

	const results = await Promise.all([
		render('/base/a/b/c', links),
		render('/base', links),
		render('/base/a/b/c', links),
		render('/base/a/', links),
		render('/base/a/b/c', links, true)
	]);

	expect(results).toEqual([
		['../../about', '../../blog/hello', '../../favicon.png'],
		['./about', './blog/hello', './favicon.png'],
		['../../about', '../../blog/hello', '../../favicon.png'],
		['../about', '../blog/hello', '../favicon.png'],
		['/base/about', '/base/blog/hello', '/base/favicon.png']
	]);

	expect(resolve('about')).toBe('/base/about');
});
