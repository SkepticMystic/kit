<script>
	let { data } = $props();
</script>

<h1>Preferences</h1>
<p>Visits: {data.visits}</p>
<p>Theme: {data.theme}</p>
<p>Cookies: {data.all.join(', ')}</p>
