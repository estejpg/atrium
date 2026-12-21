<script lang="ts">
	import { goto } from '$app/navigation';
	import { tick, untrack } from 'svelte';
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import RefLink from './RefLink.svelte';
	import { study, clear, say, type Picked } from '#lib/study.svelte.ts';
	import { books, bySlug, cite, href, spans, verseTokens, verseText, inOriginal, langName, htmlLang, type Chapter, type Book } from '#lib/bible.ts';
	import { crossRefs, word, bookText, type Word } from '#lib/data.ts';
	import { prefs } from '#lib/prefs.svelte.ts';
	import { marks, find, toggleBookmark, paint, writeNote, notesNear, HUES, hueName, type Hue } from '#lib/marks.svelte.ts';

	let { ch, book }: { ch: Chapter; book: Book } = $props();

	const tokens = $derived(verseTokens(ch));
	const vs = $derived(study.verses);
	const w = $derived(study.word);

	/* --- the chapter ----------------------------------------------------- */
	const outline = $derived.by(() => {
		const out: { t: string; v: number; x?: typeof ch.blocks[0]['x'] }[] = [];
		let pending: (typeof out)[0] | null = null;
		for (const k of ch.blocks) {
			if (k.k === 'h' && k.t) { pending = { t: k.t, v: 0, x: k.x }; out.push(pending); }
			else if (pending && k.r?.length) { pending.v = k.r[0].v; pending = null; }
		}
		return out.filter((o) => o.v);
	});
	const original = $derived(ch.lang.map(langName).join(' and '));

	/* --- verses ------------------------------------------------------------ */
	let wide = $state(false);
	const xr = $derived(crossRefs(book.slug));
	const words = $derived(vs.length === 1 ? inOriginal(tokens.get(vs[0]) ?? []) : []);
	function copy(withLink: boolean) {
		const text = vs.map((v) => (vs.length > 1 ? `${v} ` : '') + verseText(tokens.get(v) ?? [])).join(' ');
		const ref = cite(book, ch.c, vs);
		const url = new URL(href(book.slug, ch.c, vs[0], vs.at(-1)), page.url.origin).href;
		navigator.clipboard?.writeText(withLink ? url : `“${text}” ${ref} (BSB)`).then(() => say(withLink ? 'Link copied' : `${ref} copied`), () => say('Your browser did not allow copying'));
	}

	/* --- the reader's own marks ------------------------------------------------- */
	const bm = $derived(vs.length ? find('bookmark', book.slug, ch.c, vs) : undefined);
	const note = $derived(vs.length ? find('note', book.slug, ch.c, vs) : undefined);
	const hues = $derived(vs.map((v) => marks.list.find((m) => m.kind === 'highlight' && m.slug === book.slug && m.c === ch.c && m.vs.includes(v))?.hue));
	const hue = $derived(hues.length && hues.every((h) => h === hues[0]) ? hues[0] : undefined);
	const near = $derived(vs.length ? notesNear(book.slug, ch.c, vs) : []);
	const vkey = $derived(`${book.slug} ${ch.c} ${vs.join(',')}`);
	let draft = $state(''), writing = $state(false), area: HTMLTextAreaElement | undefined = $state();
	$effect(() => { vkey; untrack(() => { draft = note?.note ?? ''; writing = !!note; }); });
	$effect(() => { if (study.write) untrack(() => { writing = true; tick().then(() => area?.focus()); }); });
	function mark(f: () => void, said: string) { f(); say(said); }
	const which = $derived(cite(book, ch.c, vs));

	/* --- a word ------------------------------------------------------------ */
	const entry = $derived(w?.s ? word(w.s) : Promise.resolve(undefined));
	let only = $state(-2), limit = $state(12), inBook = $state(false);
	$effect(() => { w?.s; only = -2; limit = 12; });
	const RE = /\[\[([^|]+)\|(\d+)\|(\d+)\|([^\]]+)\]\]/g;
	function parts(line: string) {
		const out: (string | { slug: string; c: number; v: number; label: string })[] = [];
		let i = 0;
		for (const m of line.matchAll(RE)) { out.push(line.slice(i, m.index), { slug: m[1], c: +m[2], v: +m[3], label: m[4] }); i = m.index! + m[0].length; }
		out.push(line.slice(i));
		return out;
	}
	function follow(u: Word['u'][0]) {
		const b = books[u[0]];
		study.seek = { slug: b.slug, c: u[1], v: u[2], o: u[3] };
		goto(href(b.slug, u[1], u[2]));
	}
	function kwic(text: string, e: string) {
		if (!e) return [text];
		const i = text.toLowerCase().indexOf(e.toLowerCase());
		return i < 0 ? [text] : [text.slice(0, i), text.slice(i, i + e.length), text.slice(i + e.length)];
	}
	const isHebrew = (s: string) => s[0] === 'H';
	/* The strength of a reference is its readers' votes at OpenBible.info. Expanded shows them all. */
	type X = [number, number, number, number, number];
	function gather(x: Record<string, X[]>) {
		const seen = new Set<string>();
		return study.verses.flatMap((v) => x[`${ch.c}:${v}`] ?? []).sort((a, z) => z[4] - a[4]).filter((r) => { const k = r.slice(0, 3).join(); return !seen.has(k) && !!seen.add(k); });
	}
	const best = (refs: X[]) => { const strong = refs.filter((r) => r[4] >= 8); return strong.length ? strong.slice(0, 8) : refs.slice(0, 4); };
</script>

<div class="study" aria-live="polite">
	{#if w}
		<header class="sh">
			<button class="ib" onclick={() => (study.word = null)} aria-label="Back to {vs.length ? cite(book, ch.c, vs) : cite(book, ch.c)}"><Icon name="prev" size={14} /></button>
			<p>Word study</p>
			<button class="ib" onclick={clear} aria-label="Close the word study"><Icon name="x" size={14} /></button>
		</header>
		{#await entry}
			<p class="quiet pad">Opening the lexicon…</p>
		{:then e}
			<section class="word">
				<p class="lemma" lang={isHebrew(w.s) ? 'hbo' : 'grc'} dir="auto">{w.g.replace(/[׃׀.,;·:\s]+$/, '')}</p>
				<p class="tr">{w.tr}{#if w.e}{' '}<span class="quiet">· “{w.e}”</span>{/if}</p>
				<p class="where">in <a href={href(w.at.slug, w.at.c, w.at.v)}>{cite(bySlug.get(w.at.slug)!, w.at.c, [w.at.v])}</a></p>
				<dl class="facts">
					{#if w.ml}<dt>Parsing</dt><dd>{w.ml.replace(/ \| /g, ' · ')}<span class="code">{w.m}</span></dd>{/if}
					{#if e}
						<dt>Lexical form</dt><dd><span lang={isHebrew(w.s) ? 'hbo' : 'grc'}>{e.l}</span> <i>{e.t}</i></dd>
						<dt>Part of speech</dt><dd>{e.pos}</dd>
						<dt>Gloss</dt><dd>{e.gloss}</dd>
						<dt>Strong’s</dt><dd>{w.s}</dd>
					{:else if !w.s}
						<dt>Strong’s</dt><dd class="quiet">The source gives this word no number, so there is no lexicon entry or concordance for it.</dd>
					{/if}
				</dl>
			</section>
			{#if e}
				{const list = $derived(e.u.filter((u) => (only === -2 || u[5] === only) && (!inBook || u[0] === book.i)))}
				{#if e.def.length}
					<details class="def">
						<summary>Definition <span class="quiet">{isHebrew(w.s) ? 'Strong, 1890' : 'STEP Bible lexicon'}</span></summary>
						{#each e.def.slice(0, 18) as line}<p>{#each parts(line) as p}{#if typeof p === 'string'}{p}{:else}<RefLink slug={p.slug} c={p.c} v1={p.v} label={p.label} />{/if}{/each}</p>{/each}
					</details>
				{/if}
				<section class="conc">
					<h3>Concordance <span class="quiet">{list.length} {list.length === 1 ? 'use' : 'uses'}{inBook ? ` in ${book.name}` : ''}</span></h3>
					<div class="chips" role="group" aria-label="Translated as">
						<button class={[{ on: only === -2 }]} onclick={() => (only = -2)}>All</button>
						{#each e.r.slice(0, 7) as [r, n], i}<button class={[{ on: only === i }]} onclick={() => { only = i; limit = 12; }}>{r} <span>{n}</span></button>{/each}
						<button class={[{ on: inBook }]} aria-pressed={inBook} onclick={() => { inBook = !inBook; limit = 12; }}>This book</button>
					</div>
					<ol class="uses">
						{#each list.slice(0, limit) as u (u.join())}
							{const b = $derived(books[u[0]])}
							{const here = $derived(w.at.slug === b.slug && w.at.c === u[1] && w.at.v === u[2] && w.at.o === u[3])}
							<li class={[{ here }]}>
								<button onclick={() => follow(u)}>
									<span class="at">{cite(b, u[1], [u[2]])} <span lang={isHebrew(w.s) ? 'hbo' : 'grc'} class="form">{e.f[u[4]]}</span></span>
									{#await bookText(b.slug)}<span class="kw quiet">…</span>{:then t}{const bits = $derived(kwic(t[u[1]]?.[u[2]] ?? '', u[5] >= 0 ? e.r[u[5]][0] : ''))}<span class="kw">{bits[0]}{#if bits[1]}<mark>{bits[1]}</mark>{bits[2]}{/if}</span>{/await}
								</button>
							</li>
						{/each}
					</ol>
					{#if list.length > limit}<button class="plain more" onclick={() => (limit += 24)}>Show more <span class="quiet">{list.length - limit} left</span></button>{/if}
				</section>
			{/if}
		{:catch}
			<p class="quiet pad">The lexicon could not be loaded. Check your connection and choose the word again.</p>
		{/await}
	{:else if vs.length}
		<header class="sh">
			<button class="ib" onclick={() => (study.verses = [])} aria-label="Back to {cite(book, ch.c)}"><Icon name="prev" size={14} /></button>
			<p>{cite(book, ch.c, vs)}</p>
			<button class="ib" onclick={clear} aria-label="Clear the selection"><Icon name="x" size={14} /></button>
		</header>
		<div class="acts">
			<button class="btn" onclick={() => copy(false)}><Icon name="copy" size={14} />Copy</button>
			<button class="btn" onclick={() => copy(true)}><Icon name="link" size={14} />Link</button>
			<button class="btn" aria-pressed={!!bm} onclick={() => mark(() => toggleBookmark(book.slug, ch.c, vs), bm ? `Bookmark on ${which} removed` : `${which} bookmarked`)}><Icon name="bookmark" size={14} />{bm ? 'Bookmarked' : 'Bookmark'}</button>
			{#if !writing}<button class="btn" onclick={() => { writing = true; tick().then(() => area?.focus()); }}><Icon name="note" size={14} />Note</button>{/if}
			<div class="hues" role="radiogroup" aria-label="Highlight {which}">
				<span class="lbl" aria-hidden="true">Highlight</span>
				<button role="radio" class="none" aria-checked={!hue && hues.every((h) => !h)} aria-label="No colour" title="No colour" onclick={() => paint(book.slug, ch.c, vs, null)}><Icon name="x" size={12} /></button>
				{#each HUES as [h, name]}<button role="radio" class="hl-{h}" aria-checked={hue === h} aria-label={name} title={name} onclick={() => mark(() => paint(book.slug, ch.c, vs, h as Hue), `${which} highlighted ${name.toLowerCase()}`)}></button>{/each}
			</div>
			{#if writing}
				<div class="note-field">
					<label for="note-field"><span>Note on {which}</span><span>{note ? 'Saved on this device' : ''}</span></label>
					<textarea id="note-field" bind:this={area} bind:value={draft} oninput={() => writeNote(book.slug, ch.c, vs, draft)} onkeydown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); area?.blur(); } }} placeholder="Write a note. It is saved as you type."></textarea>
				</div>
			{/if}
			{#if near.length}
				<ul class="near" aria-label="Other notes on these verses">
					{#each near as m (m.id)}<li><a class="plain" href={href(m.slug, m.c, m.vs[0], m.vs.at(-1))}>Note on {cite(book, m.c, m.vs)}</a><p>{m.note}</p></li>{/each}
				</ul>
			{/if}
			<p class="quiet hint">Shift-click a verse number to select a range. <kbd>B</kbd> bookmarks, <kbd>N</kbd> writes a note. <a class="plain" href="/notes">Your notes</a></p>
		</div>
		{#if words.length}
			<section>
				<h3>Words <span class="quiet">{langName(words[0][6]?.[0] === 'H' ? 'hbo' : 'grc')}, in order</span></h3>
				<ul class="wlist" dir={words[0][6]?.[0] === 'H' ? 'rtl' : 'ltr'}>
					{#each words as t}
						<li><button onclick={() => { study.word = { s: t[6], g: t[3], tr: t[4], m: t[5], ml: ch.p[t[5]] ?? '', e: t[8] === 0 ? t[0] : '', at: { slug: book.slug, c: ch.c, v: vs[0], o: t[7] } }; }}>
							<span class="g" lang={t[6]?.[0] === 'H' ? 'hbo' : 'grc'}>{t[3].replace(/[׃׀.,;·:\s]+$/, '')}</span><span class="e" dir="ltr">{t[8] === 0 ? t[0] : '—'}</span>
						</button></li>
					{/each}
				</ul>
			</section>
		{/if}
		{#await xr then x}
			{const refs = $derived(gather(x))}
			<section>
				<h3>Cross-references <span class="quiet">{refs.length}</span></h3>
				{#if refs.length}
					<div class="chips" role="group" aria-label="How many">
						<button class={[{ on: !wide }]} aria-pressed={!wide} onclick={() => (wide = false)}>Standard</button>
						<button class={[{ on: wide }]} aria-pressed={wide} onclick={() => (wide = true)}>Expanded</button>
					</div>
					<ol class="xrefs">
						{#each wide ? refs : best(refs) as r (r.join())}
							{const b = $derived(books[r[0]])}
							<li>
								<RefLink slug={b.slug} c={r[1]} v1={r[2]} v2={r[3]} label={cite(b, r[1], r[3] > r[2] ? [r[2], r[3]] : [r[2]]).replace(/(\d+), (\d+)$/, '$1–$2')} />
								{#if !wide}{#await bookText(b.slug) then t}<p class="pv">{t[r[1]]?.[r[2]]}{r[3] > r[2] ? ' …' : ''}</p>{/await}{/if}
							</li>
						{/each}
					</ol>
				{:else}<p class="quiet">None recorded for {vs.length > 1 ? 'these verses' : 'this verse'}.</p>{/if}
			</section>
		{/await}
		<section class="later">
			<h3>Coming to this panel</h3>
			<p class="quiet">Excerpts from the Fathers on this verse.</p>
		</section>
	{:else}
		<header class="sh"><p>{cite(book, ch.c)}</p></header>
		{#if outline.length}
			<section>
				<h3>In this chapter</h3>
				<ol class="outline">
					{#each outline as o}<li><a href={href(book.slug, ch.c, o.v)} onclick={(e) => { e.preventDefault(); document.getElementById(`v${o.v}`)?.dispatchEvent(new CustomEvent('reveal', { bubbles: true })); history.replaceState(history.state, '', `#${o.v}`); }}><span>{o.t}</span><span class="quiet">{o.v}</span></a></li>{/each}
				</ol>
			</section>
		{/if}
		{#if (!prefs.refs || !prefs.headings) && outline.some((o) => o.x?.length)}
			<section>
				<h3>Parallel passages</h3>
				<ul class="par">{#each outline.filter((o) => o.x?.length) as o}<li><span class="quiet">{o.t}</span>{#each o.x! as r, i}{i ? '; ' : ' '}<RefLink slug={r[1]} c={r[2]} v1={r[3]} v2={r[4]} label={r[0]} />{/each}</li>{/each}</ul>
			</section>
		{/if}
		<section>
			<h3>Study</h3>
			<p class="quiet">Choose a verse number for its cross-references and words, or any word for the {original} behind it, its forms and every place it occurs.</p>
		</section>
	{/if}
	<footer class="ed">
		<p><b>Berean Standard Bible</b>, public domain. {original} from the Berean tables{ch.lang.includes('grc') ? ' (Nestle base text)' : ' (Westminster Leningrad Codex)'}. Lexicon <a href="https://www.stepbible.org" rel="external">STEP Bible</a>, CC BY{ch.lang.includes('grc') ? '' : ', with Strong’s definitions'}. Cross-references <a href="https://www.openbible.info/labs/cross-references/" rel="external">OpenBible.info</a>, CC BY. <a href="/sources">All sources</a></p>
	</footer>
</div>
