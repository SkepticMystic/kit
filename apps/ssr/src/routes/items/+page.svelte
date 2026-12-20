<script>
	import { format_date, format_money } from '#lib';

	let { data } = $props();
</script>

<svelte:head>
	<title>Items ({data.total})</title>
</svelte:head>

<h1>Items</h1>
<p>{data.items.length} of {data.total}, generated {format_date(data.generated)}</p>
<table>
	<thead>
		<tr><th>Ref</th><th>Title</th><th>Status</th><th>Price</th><th>Owner</th><th>Created</th><th>Tags</th><th>Views</th></tr>
	</thead>
	<tbody>
		{#each data.items as item (item.id)}
			<tr class:closed={item.status === 'closed'}>
				<td><a href="/items/{item.id}">{item.ref}</a></td>
				<td>{item.title}</td>
				<td>{item.status}</td>
				<td>{format_money(item.price)}</td>
				<td title={item.owner.email}>{item.owner.name}</td>
				<td>{format_date(item.created)}</td>
				<td>{item.tags.join(', ')}</td>
				<td>{item.metrics.views}</td>
			</tr>
		{/each}
	</tbody>
</table>

<style>
	table {
		border-collapse: collapse;
		width: 100%;
	}
	td,
	th {
		padding: 2px 6px;
	}
	.closed {
		opacity: 0.6;
	}
</style>
