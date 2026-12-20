// fn-pair workload: parse_remote_arg(string) with the argument shapes of the commit message
const enc = (json) => Buffer.from(json).toString('base64').replaceAll('=', '').replaceAll('+', '-').replaceAll('/', '_');
export function cases() {
	return [
		[enc('[{"id":1,"page":2},"abc",2]')],
		[enc('["hello"]')],
		[enc('[{"filter":1,"sort":5},["Set",2,3,4],"a","b","c","name"]')],
		[''],
		[enc('[["Map",1,2,3,4],"k1","v1","k2","v2"]')]
	];
}
