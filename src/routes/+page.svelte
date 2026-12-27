<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import { groups, href, chapterName, bySlug } from '#lib/bible.ts';
	import { shelves, byId, at, ICONS } from '#lib/works.ts';
	import { place } from '#lib/prefs.svelte.ts';
	import { ui } from '#lib/study.svelte.ts';
	const last = $derived.by(() => {
		const p = place.last, b = p?.slug && bySlug.get(p.slug), w = p?.work && byId.get(p.work);
		return b ? { name: chapterName(b, p.c!), href: href(b.slug, p.c!) } : w ? { name: p.name, href: at(w, p.page, p.at) } : null;
	});
	/** The first few works of a shelf, across its groups: enough to say what kind of thing is there. */
	const taste = (s: (typeof shelves)[0]) => { const out: string[] = []; for (let i = 0; out.length < 5 && i < 20; i++) for (const g of s.groups) if (g.works[i] && !out.includes(g.works[i])) out.push(g.works[i]); return out.slice(0, 5).map((id) => byId.get(id)!); };
	const count = (s: (typeof shelves)[0]) => s.groups.reduce((n, g) => n + g.works.length, 0);
</script>

<svelte:head>
	<title>Atrium · classic Christian texts</title>
	<meta name="description" content="Read Scripture in English, Hebrew, Aramaic and Greek. Study words and explore the library catalog." />
</svelte:head>

<div class="page home">
	<header class="intro">
		<span class="ini big" style="--m:url(/ornament/A.svg)" aria-hidden="true"></span>
		<h1>Atrium</h1>
		<p class="lede">Read Scripture in English alongside Hebrew, Aramaic and Greek. Select a word to study its meaning and uses.</p>
		<form class="ask" action="/search" role="search"><div class="qbox"><Icon name="search" /><input type="search" name="q" aria-label="Search Scripture" placeholder="Search Scripture in English, Greek or Hebrew" autocomplete="off" /></div></form>
		<div class="acts">
			{#if last}<a class="btn primary" href={last.href}><span class="cut">Continue {last.name}</span> <Icon name="arrow" size={14} /></a>{/if}
			<a class={['btn', { primary: !last }]} href="/bible/john/1">Begin with John 1 <Icon name="arrow" size={14} /></a>
			<a class="btn" href="/plan">Today’s reading</a>
			<button class="btn" onclick={() => (ui.palette = true)}><Icon name="search" size={14} />Go to a passage <kbd>⌘K</kbd></button>
		</div>
	</header>

	<nav class="doors" aria-label="Ways in">
		<a href="/bible/john/1?view=il"><b>Interlinear</b><span>Greek or Hebrew in its own order, with the English beneath</span></a>
		<a href="/bible/john/1?view=ri"><b>Reverse</b><span>English in its own order, with the original beneath</span></a>
		<a href="/word"><b>Lexicon</b><span>13,876 words, their forms, meanings and every use</span></a>
		<a href="/sources"><b>Sources</b><span>Each edition and dataset, its licence, and how it was checked</span></a>
	</nav>

	<section class="shelf" aria-labelledby="scripture">
		<h2 id="scripture">Scripture <span class="quiet">Berean Standard Bible · Hebrew, Aramaic and Greek</span></h2>
		<div class="books">
			{#each groups as g}
				<div>
					<h3>{g.name}</h3>
					<ul>{#each g.books as b}<li><a href={href(b.slug, 1)}>{b.name}</a></li>{/each}</ul>
				</div>
			{/each}
		</div>
	</section>

	<section class="shelf" aria-labelledby="library">
		<h2 id="library">Library</h2>
		<p id="early"><a class="ref" href="/early/didache/lake-1912/1">Didache I.1 · Lake excerpt</a> · Lightfoot is not available.</p>
		<ul class="shelves">
			{#each shelves as s (s.id)}
				<li>
					<h3><Icon name={ICONS[s.id]} size={14} /><a href="/shelf/{s.id}">{s.name}</a></h3>
					<p>{s.line}.</p>
					<p class="few">{#each taste(s) as w, i (w.id)}{i ? ' · ' : ''}<a href={at(w)}>{w.title}</a>{/each}{#if count(s) > 5}{' · '}<a href="/shelf/{s.id}" class="quiet">all {count(s)}</a>{/if}</p>
				</li>
			{/each}
		</ul>
	</section>
	<p class="colophon"><a href="/sources">Sources and licences</a></p>
</div>
