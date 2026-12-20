/** @import { TsFacade } from './facade.js' */
import * as w from '../../../messages/build-warnings.js';
import { create_ts7_facade } from './ts7.js';

/**
 * The TypeScript-compatible API that `sync` uses, or `undefined` if neither compiler is available.
 * It's only set once `init_typescript()` has resolved.
 * It's typed as defined so that code that checked this once doesn't need to repeat it
 * @type {TsFacade}
 */
export let ts = /** @type {TsFacade} */ (/** @type {unknown} */ (undefined));

/** @type {Promise<void> | undefined} */
let initialized;

let loaded = false;

/**
 * Loads the TypeScript API into `ts`, once. Anything that generates types or validates a tsconfig
 * must await this first. It isn't loaded on import, because processes that import the Vite plugin
 * but never sync (such as `vite preview`) don't need it.
 * @returns {Promise<void>}
 */
export function init_typescript() {
	return (initialized ??= load_typescript().then((facade) => {
		if (!loaded) set_typescript(facade);
	}));
}

/**
 * Throws if `ts` is read before `init_typescript()` has resolved, where it would otherwise look
 * as though TypeScript wasn't installed
 */
export function assert_typescript_initialized() {
	if (!loaded) {
		throw new Error('Internal error: `init_typescript()` must resolve before `ts` is used');
	}
}

/**
 * Sets the TypeScript API that `sync` uses. Only exported for tests
 * @param {TsFacade | undefined} facade
 */
export function set_typescript(facade) {
	ts = /** @type {TsFacade} */ (facade);
	loaded = true;
	initialized ??= Promise.resolve();
}

/**
 * Loads TypeScript and creates the facade implementation for its version, falling back to tsrs.
 * @param {string} [name] Load only this package instead of discovering TypeScript or tsrs
 * @returns {Promise<TsFacade | undefined>} `undefined` if no supported package is installed
 */
export async function load_typescript(name) {
	for (const package_name of name ? [name] : ['typescript', 'tsrs']) {
		/** @type {{ version?: string } | undefined} */
		let typescript;

		try {
			typescript = (await import_package(package_name)).default;
		} catch {
			// This optional compiler is not installed. Try the next package.
			continue;
		}

		const ts_version = typescript?.version ?? 'unknown';
		const [major, minor] = ts_version.split('.').map(Number);
		const version = ts_version + (package_name === 'tsrs' ? ' (tsrs)' : '');

		if (major < 7) {
			// The facade has the signatures of TypeScript 6, so this is simply its `ts` namespace.
			return /** @type {typeof import('typescript')} */ (typescript);
		}

		if (major === 7 && minor < 1) {
			w.typescript_unsupported({ version, details: 'SvelteKit needs TypeScript 7.1 or later' });
			continue;
		}

		try {
			// TypeScript 7 and tsrs expose their APIs through these subpaths
			const [sync, ast] = await Promise.all([
				import_package(`${package_name}/sync`),
				import_package(`${package_name}/ast`)
			]);

			return create_ts7_facade({ sync, ast });
		} catch (error) {
			w.typescript_unsupported({ version, details: /** @type {Error} */ (error).message });
		}
	}
}

/**
 * @param {string} specifier
 * @returns {Promise<any>}
 */
function import_package(specifier) {
	// eslint-disable-next-line kit-node-custom/require-path-to-file-url -- bare package specifier, not a path
	return import(/* @vite-ignore */ specifier);
}
