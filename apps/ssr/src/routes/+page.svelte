<script>
	import { Card } from '#lib';

	let { data } = $props();
</script>

<svelte:head>
	<title>Home</title>
</svelte:head>

<h1>Welcome{data.user ? `, ${data.user.name}` : ''}</h1>
<Card title="Getting started" subtitle="A simple page">
	<p>This page has no load function of its own; it renders the root layout's data.</p>
</Card>
