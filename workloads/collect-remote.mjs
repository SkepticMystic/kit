import path from 'node:path';
import './register-hook.mjs';
export const globals = { __SVELTEKIT_DEV__: false, __SVELTEKIT_PATHS_BASE__: '', __SVELTEKIT_PATHS_ASSETS__: '', __SVELTEKIT_PATHS_ORIGIN__: '', __SVELTEKIT_PATHS_RELATIVE__: false, __SVELTEKIT_CSRF_CHECK_ORIGIN__: true, __SVELTEKIT_HASH_ROUTING__: false, __SVELTEKIT_APP_DIR__: '_app', __SVELTEKIT_ADAPTER_NAME__: 'x' };
export function cases() {
	const data = { a: 1 };
	return [[data, {}, { remote: { explicit: null, implicit: null } }]];
}
