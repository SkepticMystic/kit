<script>
	import { Card } from '#lib';

	let { data, params } = $props();
</script>

<svelte:head>
	<title>Report 14</title>
</svelte:head>

<h1>Report 14</h1>
<Card title="Report 14" subtitle={JSON.stringify(params)}>
	<ul>
		{#each data.rows ?? [] as row (row.id)}<li>{row.label}</li>{/each}
	</ul>
</Card>
