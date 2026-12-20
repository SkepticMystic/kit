const bytes = (n) => Uint8Array.from({ length: n }, (_, i) => (i * 131 + 7) & 255);
export async function setup(mod) { delete globalThis.Buffer; return mod.base64_encode; }
export function cases() { return [[bytes(Number(process.env.WL_N))]]; }
