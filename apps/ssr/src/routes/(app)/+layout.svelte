<script>
	let { data, children } = $props();
</script>

<div class="app" data-perms={data.permissions.join(' ')}>{@render children()}</div>
