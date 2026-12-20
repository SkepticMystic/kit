import { expect, test } from 'vitest';

// `__SVELTEKIT_DEV__` is a compile-time flag that is normally replaced by the
// Vite plugin at build time; provide it here so the module can be loaded
/** @type {any} */ (globalThis).__SVELTEKIT_DEV__ = false;

const { get_node_type } = await import('./utils.js');

test('get_node_type returns the file name without its extension', () => {
	expect(get_node_type('src/routes/+page.server.ts')).toBe('+page.server');
	expect(get_node_type('src/routes/(app)/[id]/+layout.js')).toBe('+layout');
	expect(get_node_type('src/routes/blog.v2/+page@(app).server.js')).toBe('+page@(app).server');
	expect(get_node_type('+page.js')).toBe('+page');
	expect(get_node_type('src/routes/noext')).toBe('');
	expect(get_node_type('src/routes/.hidden')).toBe('');
	expect(get_node_type('src/routes/')).toBe('unknown');
	expect(get_node_type('')).toBe('unknown');
	expect(get_node_type(undefined)).toBe('unknown');
});
