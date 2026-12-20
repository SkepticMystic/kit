<script>
	import { Card } from '#lib';

	let { data, params } = $props();
</script>

<svelte:head>
	<title>Team 18</title>
</svelte:head>

<h1>Team 18</h1>
<Card title="Team 18" subtitle={JSON.stringify(params)}>
	<ul>
		{#each data.rows ?? [] as row (row.id)}<li>{row.label}</li>{/each}
	</ul>
</Card>
