import * as devalue from 'devalue';
import { rendered_env } from '<sveltekit:generated>/env/config.js';

/** @type {string} */
let payload;

/** @type {string} */
let etag;

/** @type {Headers} */
let headers;

/**
 * The public env serialized with `devalue`, for `/_app/env.js` and the pages. It is computed once,
 * as the env is set before the first request and doesn't change
 */
export function get_public_env_payload() {
	return (payload ??= devalue.uneval(rendered_env));
}

/**
 * @param {Request} request
 * @returns {Response}
 */
export function get_public_env(request) {
	etag ??= `W/${Date.now()}`;
	headers ??= new Headers({
		'content-type': 'application/javascript; charset=utf-8',
		etag
	});

	if (request.headers.get('if-none-match') === etag) {
		return new Response(undefined, { status: 304, headers });
	}

	return new Response(`export const env=${get_public_env_payload()}`, { headers });
}
