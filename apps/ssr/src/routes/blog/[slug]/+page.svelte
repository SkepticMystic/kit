<script>
	let { data } = $props();
</script>

<svelte:head>
	<title>{data.post.title}</title>
</svelte:head>

<article>
	<h1>{data.post.title}</h1>
	<p class="byline">{data.post.author.name} {data.post.author.handle} &middot; {data.post.published.slice(0, 10)}</p>
	{#each data.post.body as para, i (i)}
		<p>{para}</p>
	{/each}
</article>
<aside>
	<h2>Related</h2>
	<ul>
		{#each data.post.related as r (r.slug)}
			<li><a href="/blog/{r.slug}">{r.title}</a></li>
		{/each}
	</ul>
</aside>
