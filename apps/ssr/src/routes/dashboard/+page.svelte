<script>
	import { get_stats } from '#lib/stats.remote.js';
	import { Card } from '#lib';
</script>

<h1>Dashboard</h1>
<Card title="Stats" subtitle="remote query, awaited during SSR">
	<dl>
		{#each await get_stats() as s (s.label)}
			<dt>{s.label}</dt>
			<dd>{s.value} ({s.delta}%)</dd>
		{/each}
	</dl>
</Card>
