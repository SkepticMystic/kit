import { negotiate } from '/home/user/wt/action-json-check-method-first/packages/kit/src/utils/http.js';
export function is_action_json_request(event) {
	// check the method first, so that GET requests don't pay for parsing the `accept` header
	return (
		event.request.method === 'POST' &&
		negotiate(event.request.headers.get('accept') ?? '*/*', ['application/json', 'text/html']) ===
			'application/json'
	);
}
