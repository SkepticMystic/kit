<script>
	import { Card } from '#lib';

	let { data, params } = $props();
</script>

<svelte:head>
	<title>Team 10 member</title>
</svelte:head>

<h1>Team 10 member</h1>
<Card title="Team 10 member" subtitle={JSON.stringify(params)}>
	<ul>
		{#each data.rows ?? [] as row (row.id)}<li>{row.label}</li>{/each}
	</ul>
</Card>
<p>{data.org.name} / {data.member.id}</p>
