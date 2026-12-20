<script>
	import { enhance } from '$app/forms';

	let { data, form } = $props();
</script>

<h1>Log in</h1>
{#if form?.success}
	<p class="ok">Logged in as {form.email}</p>
{/if}
<form method="POST" action="?/login" use:enhance>
	<label>Email <input name="email" type="email" value={form?.email ?? ''} /></label>
	{#if form?.missing}<p class="error">Email is required</p>{/if}
	<label>Password <input name="password" type="password" /></label>
	{#if form?.weak}<p class="error">Password too short</p>{/if}
	<button>Log in</button>
	{#if data.logged_in}<button formaction="?/logout">Log out</button>{/if}
</form>
