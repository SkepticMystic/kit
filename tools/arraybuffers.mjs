// external memory per base64_encode call: process.memoryUsage().arrayBuffers growth over 200 calls with GC held off (gc() before)
import { pathToFileURL } from 'node:url';
const { base64_encode } = await import(pathToFileURL(process.argv[2]).href);
for (const n of [16, 1024, 65536, 1048576]) {
	const b = Uint8Array.from({ length: n }, (_, i) => i & 255);
	for (let i = 0; i < 50; i++) base64_encode(b);
	globalThis.gc();
	const a0 = process.memoryUsage().arrayBuffers;
	for (let i = 0; i < 20; i++) base64_encode(b);
	console.log(`${n} B: arrayBuffers growth per call ${((process.memoryUsage().arrayBuffers - a0) / 20).toFixed(0)} B`);
}
