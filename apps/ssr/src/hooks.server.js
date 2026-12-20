import { sequence } from '@sveltejs/kit/hooks';
import { find_user } from '#lib/server/users.js';

/** @type {import('@sveltejs/kit/hooks').Handle} */
const request_id = ({ event, resolve }) => {
	event.locals.request_id = event.request.headers.get('x-request-id') ?? 'none';
	return resolve(event);
};

/** @type {import('@sveltejs/kit/hooks').Handle} */
const auth = ({ event, resolve }) => {
	event.locals.user = find_user(event.cookies.get('session'));
	event.locals.theme = event.cookies.get('theme') === 'dark' ? 'dark' : 'light';
	return resolve(event);
};

/** @type {import('@sveltejs/kit/hooks').Handle} */
const shell = async ({ event, resolve }) => {
	const response = await resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%bench.theme%', event.locals.theme),
		filterSerializedResponseHeaders: (name) => name === 'content-type'
	});
	response.headers.set('x-request-id', event.locals.request_id);
	if (!response.headers.has('cache-control')) response.headers.set('cache-control', 'private, no-cache');
	return response;
};

export const handle = sequence(request_id, auth, shell);

/** @type {import('@sveltejs/kit/hooks').HandleServerError} */
export function handleError({ kind, error, event }) {
	if (globalThis.process?.env.KIT_BENCH_DEBUG) console.error(`[handleError ${kind}] ${event.url.pathname}`, error);
	if (kind === 'app') return error;
	if (kind === 'framework') return {};
	return { message: 'Internal Error', code: 'E_UNKNOWN' };
}
