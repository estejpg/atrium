<script lang="ts">
	/** The front page of a work: what it is, its whole contents, its editions. */
	import Icon from '#lib/ui/Icon.svelte';
	import Colophon from '#lib/ui/Colophon.svelte';
	import { place } from '#lib/prefs.svelte.ts';
	import { at, edName, shelfOf, host, langsOf, type Node } from '#lib/works.ts';
	let { data } = $props();
	const { w, full, toc } = $derived(data);
	const last = $derived(place.last?.work === w.id ? place.last : undefined);
	const numbers = (ns: Node[]) => ns.length > 2 && ns.every((n) => n.page && !n.kids && !n.title && n.short && n.short.length < 5);
	const count = (ns: Node[]): number => ns.reduce((n, x) => n + +!x.kids + count(x.kids ?? []), 0);
	// a contents of a few dozen lines is open; a longer one opens a part at a time
	const short = $derived(count(toc) <= 60);
</script>

<svelte:head>
	<title>{w.title}{w.author ? ` · ${w.author}` : ''} · Atrium</title>
	<meta name="description" content={full.about} />
</svelte:head>

{#snippet leaf(n: Node)}
	{#if !n.page && !n.url}<p class="quiet">{#if n.title && n.short}<span class="no">{n.short}</span>{/if}<span>{n.title || n.label}</span></p>
	{:else}<a href={n.page ? at(w, n.page) : n.url} rel={n.page ? undefined : 'external noopener'}>{#if n.title && n.short}<span class="no">{n.short}</span>{/if}<span>{n.title || n.label}</span>{#if !n.page}<Icon name="out" size={12} />{/if}</a>{/if}
{/snippet}
{#snippet list(ns: Node[], level: number)}
	{#if numbers(ns)}<div class="chs">{#each ns as n (n.page)}<a href={at(w, n.page)} aria-label={n.label}>{n.short}</a>{/each}</div>
	{:else}
		<ol class={['cl', { deep: level > 0 }]}>
			{#each ns as n, i (i)}
				<li>
					{#if n.kids}
						{#if level < 2}
							<details open={short}>
								<summary><span class="box" aria-hidden="true"></span><span>{n.title || n.label}{#if n.title && n.title !== n.label}{' '}<span class="quiet">{n.label}</span>{/if}</span></summary>
								{#if n.page}{@render leaf({ label: n.label, page: n.page })}{/if}
								{@render list(n.kids, level + 1)}
							</details>
						{:else}<p class="quiet">{n.title || n.label}</p>{#if n.page}{@render leaf({ label: n.label, page: n.page })}{/if}{@render list(n.kids, level + 1)}{/if}
					{:else}{@render leaf(n)}{/if}
				</li>
			{/each}
		</ol>
	{/if}
{/snippet}

<div class="page prose work-page">
	<p class="crumb"><a href="/shelf/{w.shelf}">{shelfOf(w.shelf).name}</a></p>
	<h1>{w.title}</h1>
	<p class="edition">{[w.author, w.date].filter(Boolean).join(' · ')}</p>
	<p class="lede">{full.about}</p>
	<div class="acts">
		{#if w.first}
			{#if last}<a class="btn primary" href={at(w, last.page, last.at)}>Continue <span class="cut">{last.name.replace(w.title + ', ', '')}</span> <Icon name="arrow" size={14} /></a>{/if}
			<a class={['btn', { primary: !last }]} href={at(w, w.first)}>{last ? 'From the beginning' : 'Read'} <Icon name="arrow" size={14} /></a>
		{/if}
		{#each full.links ?? [] as l}<a class="btn" href={l.url} rel="external noopener">{l.label} <span class="quiet">{host(l.url)}</span> <Icon name="out" size={12} /></a>{/each}
	</div>
	{#if full.elsewhere}<h2>Availability</h2><p> {full.elsewhere}</p>{/if}
	{#if count(toc) > 1}
		<h2>Contents</h2>
		{@render list(toc, 0)}
	{/if}
	{#if full.editions.length}
		<h2>{full.editions.length === 1 ? 'Edition' : 'Editions'} <span class="quiet">{langsOf(w).join(', ')}</span></h2>
		{#each full.editions as e (e.id)}<h3 class="edh">{edName(w, e.id)}</h3><Colophon ed={e} />{/each}
	{/if}
</div>
