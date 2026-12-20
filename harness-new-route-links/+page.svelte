<script>
	import { resolve, asset } from '$app/paths';
	const statics = ['/about', '/pricing', '/settings/profile', '/login', '/items'];
	const grouped = Array.from({ length: 10 }, (_, i) => `/(app)/admin/section-${i + 1}`);
	const ids = ['a1', 'b2', 'c3', 'd4', 'e5'];
</script>

<h1>Links</h1>
<img src={asset('/favicon.png')} alt="" />
<img src={asset('/logo.svg')} alt="" />
<img src={asset('/hero.jpg')} alt="" />
<ul>
	{#each statics as p}<li><a href={resolve(p)}>{p}</a></li>{/each}
	{#each grouped as p}<li><a href={resolve(p)}>{p}</a></li>{/each}
	{#each ids as id}<li><a href={resolve('/blog/[slug]', { slug: id })}>{id}</a></li>{/each}
</ul>
