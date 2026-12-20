<script>
	import { Card } from '#lib';

	let { data, params } = $props();
</script>

<svelte:head>
	<title>Admin section 7</title>
</svelte:head>

<h1>Admin section 7</h1>
<Card title="Admin section 7" subtitle={JSON.stringify(params)}>
	<ul>
		{#each data.rows ?? [] as row (row.id)}<li>{row.label}</li>{/each}
	</ul>
</Card>
