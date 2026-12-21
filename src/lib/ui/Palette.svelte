<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import { ui } from '#lib/study.svelte.ts';
	import { books, bySlug, findBooks, parse, href, chapterName, testament } from '#lib/bible.ts';
	import { collections } from '#lib/catalog.ts';

	let dialog: HTMLDialogElement;
	let q = $state(''), at = $state(0);
	$effect(() => {
		if (ui.palette && !dialog.open) { q = ''; at = 0; dialog.showModal(); }
		else if (!ui.palette && dialog.open) dialog.close();
	});
	const hit = $derived(parse(q));
	const here = $derived(page.params.book ? bySlug.get(page.params.book) : undefined);
	const shown = $derived(q.trim() ? findBooks(q.replace(/\s*\d+([:. ,\-–]\d*)*\s*$/, '')).slice(0, 7) : []);
	const chosen = $derived(q.trim() ? (hit?.b ?? shown[at]) : here);
	const matches = $derived(q.trim().length > 2 ? collections.flatMap((c) => c.works.filter((w) => (w.name + c.name).toLowerCase().includes(q.trim().toLowerCase())).map((w) => ({ c, w }))).slice(0, 4) : []);
	const readings = $derived(matches.filter(({ w }) => w.href));
	const searchIndex = $derived(shown.length + readings.length);
	const go = (u: string) => { ui.palette = false; goto(u); };
	const asSearch = $derived(q.trim().length > 1 && !hit?.c);
	const searchHref = $derived(`/search?q=${encodeURIComponent(q.trim())}`);
	function enter(e: SubmitEvent) {
		e.preventDefault();
		if (hit?.c) go(href(hit.b.slug, hit.c, hit.v1, hit.v2));
		else if (shown[at]) go(href(shown[at].slug, 1));
		else if (readings[at - shown.length]) go(readings[at - shown.length].w.href!);
		else if (asSearch) go(searchHref);
	}
	function keys(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') { e.preventDefault(); at = Math.min(at + 1, searchIndex - (asSearch ? 0 : 1)); }
		if (e.key === 'ArrowUp') { e.preventDefault(); at = Math.max(at - 1, 0); }
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} class="palette" aria-label="Go to a passage or search" onclose={() => (ui.palette = false)} onclick={(e) => e.target === dialog && (ui.palette = false)}>
	<form onsubmit={enter}>
		<Icon name="search" />
		<!-- svelte-ignore a11y_autofocus -->
		<input autofocus bind:value={q} oninput={() => (at = 0)} onkeydown={keys} placeholder="John 1:14, Ps 23, or a word to search for" aria-label="Go to a passage, or search the text" autocomplete="off" spellcheck="false" />
		<kbd>Esc</kbd>
	</form>
	<div class="found">
		{#if hit?.c}
			<button class="line on" onclick={() => go(href(hit.b.slug, hit.c!, hit.v1, hit.v2))}><Icon name="arrow" size={14} /><span>{chapterName(hit.b, hit.c)}{hit.v1 ? `:${hit.v1}${hit.v2 ? `–${hit.v2}` : ''}` : ''}</span><kbd>Enter</kbd></button>
		{:else}
			{#each shown as b, i}<button class={['line', { on: i === at }]} onclick={() => { q = b.name + ' '; dialog.querySelector('input')?.focus(); }}><Icon name="book" size={14} /><span>{b.name}</span><small>{b.ch} {b.ch === 1 ? 'chapter' : 'chapters'}</small></button>{/each}
		{/if}
		{#each readings as { c, w }, i}
			<a class={['line', { on: at === shown.length + i }]} href={w.href} onclick={() => (ui.palette = false)}><Icon name={c.icon} size={14} /><span>{w.name} · {w.note}</span>{#if at === shown.length + i}<kbd>Enter</kbd>{/if}</a>
		{/each}
		{#if asSearch}<a class={['line', { on: at === searchIndex }]} href={searchHref} onclick={() => (ui.palette = false)}><Icon name="search" size={14} /><span>Search the text for “{q.trim()}”</span>{#if at === searchIndex}<kbd>Enter</kbd>{/if}</a>{/if}
		{#each matches.filter(({ w }) => !w.href) as { c, w }}<p class="line later"><Icon name={c.icon} size={14} /><span>{w.name}{w.note ? ` ${w.note}` : ''}</span><small>Not in the library yet</small></p>{/each}

		{#if chosen}
			<div class="grid" role="group" aria-label="Chapters of {chosen.name}">
				<p class="quiet">{chosen.name}</p>
				<div class="chs">{#each Array.from({ length: chosen.ch }, (_, i) => i + 1) as c}<a href={href(chosen.slug, c)} aria-label="{chosen.name} {c}" aria-current={here === chosen && +page.params.chapter! === c ? 'page' : undefined} onclick={() => (ui.palette = false)}>{c}</a>{/each}</div>
			</div>
		{/if}
		{#if !q.trim()}
			{#each ['ot', 'nt'] as t}
				<div class="grid"><p class="quiet">{t === 'ot' ? 'Old Testament' : 'New Testament'}</p>
					<div class="names">{#each books.filter((b) => testament(b) === t) as b}<button onclick={() => { q = b.name + ' '; dialog.querySelector('input')?.focus(); }} title={b.name}>{b.short}</button>{/each}</div></div>
			{/each}
		{/if}
	</div>
</dialog>
