<script>
	import { page } from '$app/state';

	/** @type {{ links: { href: string, label: string }[] }} */
	let { links } = $props();
</script>

<nav>
	<ul>
		{#each links as link (link.href)}
			<li>
				<a href={link.href} aria-current={page.url.pathname === link.href ? 'page' : undefined}>{link.label}</a>
			</li>
		{/each}
	</ul>
</nav>

<style>
	ul {
		display: flex;
		gap: 1rem;
		list-style: none;
		padding: 0;
	}
	a[aria-current='page'] {
		font-weight: bold;
	}
</style>
