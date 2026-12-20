<script>
	/** @type {{ title: string, subtitle?: string, children?: import('svelte').Snippet }} */
	let { title, subtitle, children } = $props();
</script>

<section class="card">
	<header>
		<h3>{title}</h3>
		{#if subtitle}<small>{subtitle}</small>{/if}
	</header>
	{@render children?.()}
</section>

<style>
	.card {
		border: 1px solid #ddd;
		border-radius: 6px;
		padding: 0.5rem 1rem;
		margin: 0.5rem 0;
	}
	h3 {
		margin: 0;
		font-size: 1rem;
	}
</style>
