<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import { ui } from '#lib/study.svelte.ts';
	import { place, type Place } from '#lib/prefs.svelte.ts';
	import { inOrder, bySlug, findBooks, parse, href, chapterName, testament } from '#lib/bible.ts';
	import { shelves, byId, at as address, ICONS } from '#lib/works.ts';
	import { named, shelved, cited, titled, type Hit } from '#lib/find.ts';

	let dialog: HTMLDialogElement;
	let q = $state(''), at = $state(0);
	$effect(() => {
		if (ui.palette && !dialog.open) { q = ''; at = 0; dialog.showModal(); }
		else if (!ui.palette && dialog.open) dialog.close();
	});
	const close = () => (ui.palette = false);
	const go = (u: string) => { close(); if (u[0] === '/') goto(u); else location.assign(u); };

	/* --- Scripture ---------------------------------------------------------------- */
	const hit = $derived(parse(q));
	const here = $derived(page.params.book ? bySlug.get(page.params.book) : undefined);
	const work = $derived(page.params.work ? byId.get(page.params.work) : undefined);
	const books = $derived(q.trim() ? findBooks(q.replace(/\s*\d+([:. ,\-–]\d*)*\s*$/, '')).slice(0, 7) : []);
	const recent = $derived(place.recent.flatMap((p: Place) => {
		if (p.work !== undefined) { const w = byId.get(p.work); return w && !(work === w && page.params.page === p.page) ? [{ href: address(w, p.page), name: p.name }] : []; }
		const b = bySlug.get(p.slug);
		return b && p.c >= 1 && p.c <= b.ch && !(here === b && +page.params.chapter! === p.c) ? [{ href: href(b.slug, p.c), name: chapterName(b, p.c) }] : [];
	}).slice(0, 6));

	/* --- the library ----------------------------------------------------------------- */
	const byName = $derived(q.trim().length > 1 ? [...shelved(q), ...named(q)] : []);
	let more = $state<{ q: string; places: Hit[]; titles: Hit[] }>({ q: '', places: [], titles: [] });
	$effect(() => {
		const s = q.trim(), w = work;
		if (s.length < 2 && !(w && /^\d$/.test(s))) { more = { q: s, places: [], titles: [] }; return; }
		const wait = setTimeout(async () => {
			// "94" in the Summa is question 94 of the part being read, or of the work
			const inside = w && /^([ivxlc\d]|q\.|a\.|art|ch|can|canon)/i.test(s) ? await cited(`${w.title} ${s}`).catch(() => []) : [];
			const [places, titles] = await Promise.all([cited(s).catch(() => []), titled(s, 6).then((t) => t.hits, () => [])]);
			if (q.trim() === s) more = { q: s, places: [...inside, ...places.filter((p) => !inside.some((x) => x.href === p.href))].slice(0, 5), titles };
		}, 60);
		return () => clearTimeout(wait);
	});
	const searchHref = $derived(`/search?q=${encodeURIComponent(q.trim())}`);

	/* --- one list, moved through with the arrows ----------------------------------------- */
	type Line = { href?: string; fill?: string; icon: string; name: string; small?: string; out?: boolean };
	const line = (h: Hit): Line => ({ href: h.href, icon: ICONS[h.shelf], name: h.label, small: h.sub, out: h.out });
	const lines: Line[] = $derived.by(() => {
		if (!q.trim()) return [];
		const out: Line[] = [];
		if (/^didache(?: i\.1| 1)?$/i.test(q.trim())) out.push({href:'/early/didache/lake-1912/1',name:'Didache I.1 · Lake excerpt',icon:'lamp'});
		if (hit?.c) out.push({ href: href(hit.b.slug, hit.c, hit.v1, hit.v2), icon: 'arrow', name: `${chapterName(hit.b, hit.c)}${hit.v1 ? `:${hit.v1}${hit.v2 ? `–${hit.v2}` : ''}` : ''}` });
		out.push(...more.places.map(line));
		if (!hit?.c) out.push(...books.map((b) => ({ fill: b.name + ' ', icon: 'book', name: b.name, small: `${b.ch} ${b.ch === 1 ? 'chapter' : 'chapters'}` })));
		const works = byName.map(line).filter((x) => !more.places.some((p) => p.href === x.href)).slice(0, books.length || more.places.length ? 5 : 8);
		out.push(...works, ...more.titles.map(line));
		if (q.trim().length > 1 && !hit?.c) out.push({ href: searchHref, icon: 'search', name: `Search Scripture for “${q.trim()}”` });
		return out;
	});
	const chosen = $derived(q.trim() ? (hit?.b ?? books[at]) : here);
	function take(l?: Line) {
		if (!l) return;
		if (l.fill !== undefined) { if (bySlug.get(findBooks(l.fill)[0]?.slug ?? '')) go(href(findBooks(l.fill)[0].slug, 1)); }
		else go(l.href!);
	}
	function fill(s: string) { q = s; at = 0; dialog.querySelector('input')?.focus(); }
	function keys(e: KeyboardEvent) {
		if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
		e.preventDefault();
		at = Math.max(0, Math.min(at + (e.key === 'ArrowDown' ? 1 : -1), lines.length - 1));
		dialog.querySelectorAll('.line')[at]?.scrollIntoView({ block: 'nearest' });
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} class="palette" aria-label="Go to a passage or search" onclose={close} onclick={(e) => e.target === dialog && close()}>
	<form onsubmit={(e) => { e.preventDefault(); take(lines[at]); }}>
		<Icon name="search" />
		<!-- svelte-ignore a11y_autofocus -->
		<input autofocus bind:value={q} oninput={() => (at = 0)} onkeydown={keys} placeholder="John 1:14, Didache I.1, or a word" aria-label="Go to a passage, or search Scripture" autocomplete="off" spellcheck="false" />
		<kbd>Esc</kbd>
	</form>
	<div class="found">
		{#each lines as l, i (i)}
			{#if l.fill !== undefined}<button class={['line', { on: i === at }]} onclick={() => fill(l.fill!)}><Icon name={l.icon} size={14} /><span>{l.name}</span><small>{l.small}</small></button>
			{:else}<a class={['line', { on: i === at }]} href={l.href} rel={l.out ? 'external noopener' : undefined} onclick={close}><Icon name={l.icon} size={14} /><span>{l.name}{#if l.small}<span class="quiet under">{l.small}</span>{/if}</span>{#if i === at}<kbd>Enter</kbd>{/if}</a>{/if}
		{/each}

		{#if !q.trim() && recent.length}
			<div class="grid" role="group" aria-label="Recently read">
				<p class="quiet">Recently read</p>
				<div class="recent">{#each recent as r (r.href)}<a href={r.href} onclick={close}>{r.name}</a>{/each}</div>
			</div>
		{/if}
		{#if chosen}
			<div class="grid" role="group" aria-label="Chapters of {chosen.name}">
				<p class="quiet">{chosen.name}</p>
				<div class="chs">{#each Array.from({ length: chosen.ch }, (_, i) => i + 1) as c}<a href={href(chosen.slug, c)} aria-label="{chosen.name} {c}" aria-current={here === chosen && +page.params.chapter! === c ? 'page' : undefined} onclick={close}>{c}</a>{/each}</div>
			</div>
		{/if}
		{#if !q.trim()}
			{#each ['ot', 'nt'] as t}
				<div class="grid"><p class="quiet">{t === 'ot' ? 'Old Testament' : 'New Testament'}</p>
					<div class="names">{#each inOrder.filter((b) => testament(b) === t) as b (b.slug)}<button onclick={() => fill(b.name + ' ')} title={b.name}>{b.short}</button>{/each}</div></div>
			{/each}
			<div class="grid"><p class="quiet">Library</p>
				<div class="recent">{#each shelves as s (s.id)}<a href="/shelf/{s.id}" onclick={close}>{s.name}</a>{/each}</div></div>
		{/if}
	</div>
</dialog>
