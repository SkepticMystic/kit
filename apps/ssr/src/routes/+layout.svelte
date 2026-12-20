<script>
	import { Nav } from '#lib';

	let { data, children } = $props();
</script>

<svelte:head>
	<meta name="description" content="kit-bench SSR fixture" />
</svelte:head>

<header class="top">
	<Nav links={data.nav} />
	{#if data.user}
		<span class="user">{data.user.name} ({data.user.roles.join(', ')})</span>
	{:else}
		<a href="/login">Log in</a>
	{/if}
</header>

<main>
	{@render children()}
</main>

<footer>flags: {Object.keys(data.flags).join(', ')}</footer>

<style>
	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	main {
		max-width: 60rem;
		margin: 0 auto;
	}
</style>
