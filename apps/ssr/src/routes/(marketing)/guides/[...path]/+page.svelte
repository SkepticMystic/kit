<script>
	import { Card } from '#lib';

	let { data, params } = $props();
</script>

<svelte:head>
	<title>Guide</title>
</svelte:head>

<h1>Guide</h1>
<Card title="Guide" subtitle={JSON.stringify(params)}>
	<ul>
		{#each data.rows ?? [] as row (row.id)}<li>{row.label}</li>{/each}
	</ul>
</Card>
<p>{data.segments.join(' / ')}</p>
