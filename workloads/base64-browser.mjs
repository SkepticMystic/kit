// base64_encode with globalThis.Buffer removed => browser branch (btoa is Node's)
const bytes = (n) => Uint8Array.from({ length: n }, (_, i) => (i * 131 + 7) & 255);
export async function setup(mod) { delete globalThis.Buffer; return mod.base64_encode; }
export function cases() { return [56, 1600, 100000, 0, 1, 32768, 32769, 65536, 65537].map((n) => [bytes(n)]); }
