// resolve hook: stub kit's virtual `<sveltekit:generated>/...` imports so server modules load in plain Node
export async function resolve(spec, ctx, next) {
	if (spec.startsWith('<sveltekit:generated>')) return { url: 'data:text/javascript,' + encodeURIComponent('export const options={},rendered_env={},get_hooks=async()=>({}),set_env=()=>{},public_env={},private_env={};export default {}'), shortCircuit: true };
	return next(spec, ctx);
}
