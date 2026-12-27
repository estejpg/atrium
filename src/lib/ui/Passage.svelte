<script lang="ts">
	/** The panel beside a page of the library: the passage chosen, or else the page. */
	import { tick, untrack } from 'svelte';
	import Icon from './Icon.svelte';
	import RefLink from './RefLink.svelte';
	import { reportUrl } from '#lib/report.ts';
	import { study, say } from '#lib/study.svelte.ts';
	import { marks, setLib, HUES, type Hue } from '#lib/marks.svelte.ts';
	import { bySlug, byOrder } from '#lib/bible.ts';
	import { at, edName, passageName, placeName, plain, ref, refName, type Block, type Edition, type Full, type Page, type Ref, type Work } from '#lib/works.ts';

	let { w, full, ed, beside, main, chosen, now, close, pick }: { w: Work; full: Full; ed: Edition; beside?: Edition; main: Page; chosen: string; now: string; close: () => void; pick: (ed: string, beside: string) => void } = $props();

	const heads = $derived(main.blocks.filter((b) => b.k === 'h' && b.id && (b.n || b.t)));
	const top = $derived(Math.min(...heads.map((h) => h.l ?? 2)));
	const block = $derived(main.blocks.find((b) => b.id === chosen));
	const name = $derived(chosen ? passageName(main, chosen) : '');
	const whole = $derived([placeName(w, main), name].filter(Boolean).join(', '));

	/** Each passage of Scripture once, in the order of the Bible; a note counts with the text that calls it. */
	function refs(bs: Block[]) {
		const seen = new Map<string, Ref>();
		for (const b of bs) for (const t of [b.t ?? '', ...[...(b.t ?? '').matchAll(/data-n="([^"]+)"/g)].map((m) => main.notes?.[m[1]] ?? '')])
			for (const m of t.matchAll(/data-r="([^"]+)"/g)) { const r = ref(m[1]); if (r && bySlug.has(r.slug)) seen.set(m[1], r); }
		return [...seen.values()].sort((a, z) => byOrder(bySlug.get(a.slug)!, bySlug.get(z.slug)!) || a.c - z.c || (a.v1 ?? 0) - (z.v1 ?? 0));
	}
	const cited = $derived(refs(block ? [block] : main.blocks));
	let all = $state(false);
	$effect(() => { main; chosen; untrack(() => (all = false)); });

	const mine = $derived(marks.lib.filter((m) => m.work === w.id && m.page === main.id && m.at === chosen));
	const bm = $derived(mine.find((m) => m.kind === 'bookmark')), hue = $derived(mine.find((m) => m.kind === 'highlight')?.hue), note = $derived(mine.find((m) => m.kind === 'note')?.note);
	const spot = $derived({ work: w.id, page: main.id, at: chosen, name: whole });
	let draft = $state(''), writing = $state(false), area: HTMLTextAreaElement | undefined = $state();
	$effect(() => { chosen; main.id; untrack(() => { draft = note ?? ''; writing = !!note; }); });
	let asked = study.write;
	$effect(() => { if (study.write !== asked) { asked = study.write; untrack(() => { writing = true; tick().then(() => area?.focus()); }); } });
	function copy(link: boolean) {
		const url = new URL(at(w, main.id, chosen), location.origin).href, text = plain(block?.t ?? '');
		navigator.clipboard?.writeText(link ? url : `“${text}” ${w.author ? `${w.author}, ` : ''}${whole} (${ed.by}, ${ed.year})`).then(() => say(link ? 'Link copied' : 'Passage copied'), () => say('Your browser did not allow copying'));
	}
	const texts = $derived(w.eds.filter((e) => !e[3]));
	const lacks = (id: string) => !!full.editions.find((e) => e.id === id)?.lacks?.includes(main.id);
</script>

<div class="study">
	{#if chosen && block}
		<header class="sh">
			<button class="ib" onclick={close} aria-label="Back to the page"><Icon name="prev" size={14} /></button>
			<p>{name || 'This passage'}</p>
			<button class="ib" onclick={close} aria-label="Let the passage go"><Icon name="x" size={14} /></button>
		</header>
		<div class="acts">
			<button class="btn" onclick={() => copy(false)}><Icon name="copy" size={14} />Copy</button>
			<button class="btn" onclick={() => copy(true)}><Icon name="link" size={14} />Link</button>
			<button class="btn" aria-pressed={!!bm} onclick={() => { say(bm ? 'Bookmark removed' : 'Bookmarked'); setLib(spot, 'bookmark', bm ? null : {}); }}><Icon name="bookmark" size={14} />{bm ? 'Bookmarked' : 'Bookmark'}</button>
			{#if !writing}<button class="btn" onclick={() => { writing = true; tick().then(() => area?.focus()); }}><Icon name="note" size={14} />Note</button>{/if}
			<div class="hues" role="radiogroup" aria-label="Highlight this passage">
				<span class="lbl" aria-hidden="true">Highlight</span>
				<button role="radio" class="none" aria-checked={!hue} aria-label="No colour" title="No colour" onclick={() => setLib(spot, 'highlight', null)}><Icon name="x" size={12} /></button>
				{#each HUES as [h, label]}<button role="radio" class="hl-{h}" aria-checked={hue === h} aria-label={label} title={label} onclick={() => { setLib(spot, 'highlight', { hue: h as Hue }); say(`Highlighted ${label.toLowerCase()}`); }}></button>{/each}
			</div>
			{#if writing}
				<div class="note-field">
					<label for="lib-note"><span>Your note</span><span>{note ? 'Saved on this device' : ''}</span></label>
					<textarea id="lib-note" bind:this={area} bind:value={draft} oninput={() => setLib(spot, 'note', { note: draft })} onkeydown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); area?.blur(); } }} placeholder="Write a note. It is saved as you type."></textarea>
				</div>
			{/if}
			<p class="quiet report"><a class="plain" rel="external" href={reportUrl({ title: whole, where: `${new URL(at(w, main.id, chosen), location.origin).href} (${whole}; ${ed.title}, ${ed.by}, ${ed.year})`, shows: plain(block?.t ?? '') })}>Report a wrong word in this passage</a></p>
			<p class="quiet hint"><kbd>J</kbd> and <kbd>K</kbd> go to the next and last passage. <a class="plain" href="/notes">Your notes</a></p>
		</div>
	{:else}
		<header class="sh"><p>{heads.length > 1 ? 'On this page' : 'This text'}</p><button class="ib only-mid" onclick={() => (study.open = false)} aria-label="Close"><Icon name="x" size={14} /></button></header>
		{#if heads.length > 1}
			<section>
				<h3 class="vh">Headings</h3>
				<ol class="outline heads">
					{#each heads as h (h.id)}<li class={[{ deep: (h.l ?? 2) > top }]}><a href="#{h.id}" aria-current={now === h.id ? 'location' : undefined}>{#if h.n && h.t}<span class="quiet">{h.n.replace(/^(Article|Chapter|Canon|Question|Section|Articulus|Caput)\s+/, '')}</span>{/if}<span>{plain(h.t || h.n || '')}</span></a></li>{/each}
				</ol>
			</section>
		{/if}
		<section>
			<h3>{w.title}</h3>
			<p class="about-work">{full.about}</p>
			<p><a class="plain" href="/read/{w.id}">{w.n > 1 ? 'Contents and editions' : 'About this work'}</a></p>
		</section>
	{/if}
	{#if !chosen && w.eds.length > 1}
		<section>
			<h3 id="eds">Editions</h3>
			<ul class="eds" aria-labelledby="eds">
				{#each w.eds as e (e[0])}
					{const main = $derived(ed.id === e[0])}
					{const by = $derived(beside?.id === e[0])}
					<li>
						<span>{edName(w, e[0])}{#if e[2] !== edName(w, e[0])}<span class="quiet">{e[2]}</span>{/if}</span>
						{#if lacks(e[0])}<span class="quiet">not on this page</span>
						{:else}
							{#if !e[3]}<button class={['chip', { on: main }]} aria-pressed={main} onclick={() => pick(e[0], by ? '' : (beside?.id ?? ''))} aria-label="Read {edName(w, e[0])}">Read</button>{/if}
							{#if !main}<button class={['chip', { on: by }]} aria-pressed={by} onclick={() => pick(ed.id, by ? '' : e[0])} aria-label="Set {edName(w, e[0])} beside it">Beside</button>{/if}
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	{#if cited.length}
		<section>
			<h3>Scripture {chosen ? 'here' : 'on this page'} <span class="quiet">{cited.length}</span></h3>
			<ol class="cites">{#each all || cited.length < 26 ? cited : cited.slice(0, 24) as r}<li><RefLink slug={r.slug} c={r.c} v1={r.v1} v2={r.c2 ? 999 : r.v2} label={refName(r)} /></li>{/each}</ol>
			{#if !all && cited.length >= 26}<button class="plain more" onclick={() => (all = true)}>All {cited.length}</button>{/if}
		</section>
	{/if}
	<footer class="ed"><p><b>{ed.title}</b>, {ed.by}, {ed.year}. {ed.licence}. <a href="/sources#{ed.sources[0]}">Source</a></p></footer>
</div>
