<script>
	import { Card } from '#lib';

	let { data, params } = $props();
</script>

<svelte:head>
	<title>Team 17</title>
</svelte:head>

<h1>Team 17</h1>
<Card title="Team 17" subtitle={JSON.stringify(params)}>
	<ul>
		{#each data.rows ?? [] as row (row.id)}<li>{row.label}</li>{/each}
	</ul>
</Card>
