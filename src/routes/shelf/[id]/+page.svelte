<script lang="ts">
	import Shelf from '#lib/ui/Shelf.svelte';
	import { byId, langsOf } from '#lib/works.ts';
	let { data } = $props();
	const shelf = $derived(data.shelf);
	const works = $derived(shelf.groups.flatMap((g) => g.works.map((id) => byId.get(id)!)));
	const here = $derived(works.filter((w) => w.eds.length)), notices = $derived(works.filter((w) => !w.eds.length && !w.out).length);
	const langs = $derived([...new Set(here.flatMap(langsOf))]);
	const list = (xs: string[]) => xs.join(', ').replace(/, ([^,]+)$/, ' and $1');
</script>

<svelte:head>
	<title>{shelf.name} · Atrium</title>
	<meta name="description" content="{shelf.line}." />
</svelte:head>

<div class="page prose shelf-page">
	<h1 id="shelf">{shelf.name}</h1>
	<p class="lede">{shelf.line}.</p>
	{#if here.length}<p class="quiet">{here.length} {here.length === 1 ? 'work' : 'works'} in {list(langs)}.</p>{/if}
	{#if notices}<p class="quiet">{notices} {notices === 1 ? 'catalog entry' : 'catalog entries'} without a reading edition.</p>{/if}
	<Shelf {shelf} />
	<p class="colophon"><a href="/sources">Sources and licences</a></p>
</div>
