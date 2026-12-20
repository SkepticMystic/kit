import { expect, test, vi } from 'vitest';
import { memoize_node_loader } from './utils.js';

/** @type {import('types').CSRPageNode} */
const node = { component: /** @type {any} */ (() => {}), universal: {} };

test('memoize_node_loader shares one import between callers', async () => {
	const loader = vi.fn(() => Promise.resolve(node));
	const memoized = memoize_node_loader(loader);

	const pending = [memoized(), memoized()];
	expect(pending[0]).toBe(pending[1]);
	expect(await Promise.all(pending)).toEqual([node, node]);

	expect(await memoized()).toBe(node);
	expect(loader).toHaveBeenCalledTimes(1);
});

test('memoize_node_loader imports again after a failed import', async () => {
	const error = new Error('Failed to fetch dynamically imported module');
	const loader = vi.fn().mockRejectedValueOnce(error).mockResolvedValue(node);
	const memoized = memoize_node_loader(loader);

	await expect(memoized()).rejects.toBe(error);
	expect(await memoized()).toBe(node);
	expect(await memoized()).toBe(node);
	expect(loader).toHaveBeenCalledTimes(2);
});

test('memoize_node_loader imports again after an import that resolved to nothing', async () => {
	// what Vite's preload helper resolves to when a `vite:preloadError` listener prevents the error
	const loader = vi.fn().mockResolvedValueOnce(undefined).mockResolvedValue(node);
	const memoized = memoize_node_loader(loader);

	expect(await memoized()).toBe(undefined);
	expect(await memoized()).toBe(node);
	expect(await memoized()).toBe(node);
	expect(loader).toHaveBeenCalledTimes(2);
});
