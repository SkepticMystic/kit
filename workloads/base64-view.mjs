// base64_encode on the server (Buffer present). WL_N: size in bytes; unset => identity check set
const bytes = (n) => Uint8Array.from({ length: n }, (_, i) => (i * 131 + 7) & 255);
export function cases() {
	if (process.env.WL_MODE === 'u16') return [[new Uint16Array([1, 2, 3]).subarray(1)]]; // out of contract (not a Uint8Array)
	if (process.env.WL_N) return [[bytes(Number(process.env.WL_N))]];
	const big = bytes(70000);
	return [0, 1, 16, 1024, 65536, 70000].map((n) => [bytes(n)]).concat([
		[big.subarray(5, 100)], [big.subarray(8, 20000)], [new Uint8Array(big.buffer, 3, 0)],
		[new Uint8Array(new SharedArrayBuffer(64)).fill(9).subarray(3, 40)],
	]);
}
