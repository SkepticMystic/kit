/** @type {import('./$types').LayoutServerLoad} */
export function load({ locals }) {
	return {
		user: locals.user,
		theme: locals.theme,
		nav: [
			{ href: '/', label: 'Home' },
			{ href: '/items', label: 'Items' },
			{ href: '/blog/hello-world', label: 'Blog' },
			{ href: '/dashboard', label: 'Dashboard' },
			{ href: '/stream', label: 'Stream' },
			{ href: '/prefs', label: 'Preferences' },
			{ href: '/login', label: 'Log in' }
		],
		flags: { beta: true, new_nav: false, max_upload: 10_485_760 }
	};
}
