<script>
	let { data } = $props();
</script>

<h1>Streaming</h1>
<ul>
	{#each data.eager as e (e.id)}<li>{e.label}</li>{/each}
</ul>
{#await data.lazy}
	<p>Loading...</p>
{:then rows}
	<ul>
		{#each rows as r (r.id)}<li>{r.label} {r.at.toISOString()}</li>{/each}
	</ul>
{/await}
