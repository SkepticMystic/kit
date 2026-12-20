import { fail, redirect } from '@sveltejs/kit';

/** @type {import('./$types').PageServerLoad} */
export function load({ locals }) {
	return { logged_in: !!locals.user };
}

/** @type {import('./$types').Actions} */
export const actions = {
	login: async ({ request, cookies }) => {
		const form = await request.formData();
		const email = String(form.get('email') ?? '');
		const password = String(form.get('password') ?? '');
		if (!email.includes('@')) return fail(400, { email, missing: true });
		if (password.length < 8) return fail(400, { email, weak: true });
		cookies.set('session', 'other-session', { path: '/', httpOnly: true, sameSite: 'lax', maxAge: 3600 });
		return { success: true, email };
	},
	logout: async ({ cookies }) => {
		cookies.delete('session', { path: '/' });
		redirect(303, '/');
	}
};
