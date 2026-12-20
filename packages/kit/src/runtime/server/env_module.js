import * as devalue from 'devalue';
import { rendered_env, set_env as set_generated_env } from '<sveltekit:generated>/env/config.js';

/**
 * `devalue.uneval(rendered_env)`, cached until the env is next set
 * @type {string | undefined}
 */
let payload;

/** @type {string} */
let body;

/** @type {string} */
let etag;

/** @type {Headers} */
let headers;

/**
 * @param {Record<string, string | undefined>} env
 */
export function set_env(env) {
	set_generated_env(env);
	payload = undefined;
}

/**
 * The dynamic public env, serialized with `devalue`
 */
export function get_public_env_payload() {
	return (payload ??= devalue.uneval(rendered_env));
}

/**
 * @param {Request} request
 * @returns {Response}
 */
export function get_public_env(request) {
	body ??= `export const env=${get_public_env_payload()}`;
	etag ??= `W/${Date.now()}`;
	headers ??= new Headers({
		'content-type': 'application/javascript; charset=utf-8',
		etag
	});

	if (request.headers.get('if-none-match') === etag) {
		return new Response(undefined, { status: 304, headers });
	}

	return new Response(body, { headers });
}
