<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import { groups, href, chapterName, bySlug } from '#lib/bible.ts';
	import { collections } from '#lib/catalog.ts';
	import { place } from '#lib/prefs.svelte.ts';
	import { ui } from '#lib/study.svelte.ts';
	const last = $derived(place.last && bySlug.get(place.last.slug) ? { b: bySlug.get(place.last.slug)!, c: place.last.c } : null);
</script>

<svelte:head>
	<title>Atrium · classic Christian texts</title>
	<meta name="description" content="Scripture in English, Hebrew and Greek, word by word, with the creeds, councils, confessions and Aquinas to follow. Public-domain editions, each named." />
</svelte:head>

<div class="page home">
	<header class="intro">
		<span class="ini big" style="--m:url(/ornament/A.svg)" aria-hidden="true"></span>
		<h1>Atrium</h1>
		<p class="lede">A library of classic Christian texts, set for reading. Scripture comes first: the whole Bible in English, with the Hebrew and Greek under every word.</p>
		<div class="acts">
			{#if last}<a class="btn primary" href={href(last.b.slug, last.c)}>Continue {chapterName(last.b, last.c)} <Icon name="arrow" size={14} /></a>{/if}
			<a class={['btn', { primary: !last }]} href="/bible/john/1">Begin with John 1 <Icon name="arrow" size={14} /></a>
			<button class="btn" onclick={() => (ui.palette = true)}><Icon name="search" size={14} />Go to a passage <kbd>⌘K</kbd></button>
		</div>
	</header>

	<section class="shelf" aria-labelledby="scripture">
		<h2 id="scripture">Scripture <span class="quiet">Berean Standard Bible · Hebrew, Aramaic and Greek · 66 books</span></h2>
		<div class="books">
			{#each groups as g}
				<div>
					<h3>{g.name}</h3>
					<ul>{#each g.books as b}<li><a href={href(b.slug, 1)}>{b.name}</a></li>{/each}</ul>
				</div>
			{/each}
		</div>
	</section>

	<section class="shelf" aria-labelledby="next">
		<h2 id="next">Other collections <span class="quiet">Links open excerpts collated with their printed edition. Full editions are being prepared.</span></h2>
		<dl class="coming">
			{#each collections as c}
				<div id={c.id}>
					<dt><Icon name={c.icon} size={14} />{c.name}</dt>
					<dd>
						{c.line}.
						{#each c.works as w}
							{#if w.href}<a class="reading" href={w.href}>{w.name} · {w.note}</a>{/if}
						{/each}
						<br /><span class="quiet">{c.blocked ? c.blocked : `Candidate: ${c.candidate}`}.</span>
					</dd>
				</div>
			{/each}
		</dl>
	</section>
	<p class="colophon">Every text names its edition and licence. <a href="/sources">Sources and licences</a></p>
</div>

<style>
	.reading { color: var(--rubric); text-decoration: underline; text-underline-offset: 3px; }
</style>
