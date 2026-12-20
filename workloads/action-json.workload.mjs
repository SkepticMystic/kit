// fn-pair workload: is_action_json_request(event) — GET with browser accept headers, enhance POST, form POST
const CHROME = 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7';
const FIREFOX = 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8';
const ev = (method, accept) => ({ request: new Request('http://x.test/', { method, headers: accept === undefined ? {} : { accept }, body: method === 'POST' ? 'a=b' : undefined }) });
export function cases() {
	const all = [
		[ev('GET', CHROME)], [ev('GET', FIREFOX)], [ev('GET', '*/*')], [ev('GET')], [ev('POST', 'application/json')],
		[ev('POST', CHROME)], [ev('HEAD', CHROME)], [ev('GET', 'application/json')]
	];
	// KIT_BENCH_CASE=i runs a single case
	return process.env.KIT_BENCH_CASE ? [all[Number(process.env.KIT_BENCH_CASE)]] : all;
}
