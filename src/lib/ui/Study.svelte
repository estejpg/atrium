<script lang="ts">
	import { goto } from '$app/navigation';
	import { tick, untrack } from 'svelte';
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import RefLink from './RefLink.svelte';
	import Definition from './Definition.svelte';
	import WordFacts from './WordFacts.svelte';
	import { study, clear, say, pickWord } from '#lib/study.svelte.ts';
	import { books, bySlug, cite, href, spans, verseTokens, verseText, inOriginal, langName, kwic, type Chapter, type Book } from '#lib/bible.ts';
	import { crossRefs, word, bookText, type Word } from '#lib/data.ts';
	import { prefs } from '#lib/prefs.svelte.ts';
	import { draw } from '#lib/card.ts';
	import { reportUrl } from '#lib/report.ts';
	import { can, isKept, keep, drop } from '#lib/offline.ts';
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
	const xr = $derived(book.canon ? Promise.resolve({}) : crossRefs(book.slug));
	const words = $derived(vs.length === 1 ? inOriginal(tokens.get(vs[0]) ?? []) : []);
	function copy(withLink: boolean) {
		const text = vs.map((v) => (vs.length > 1 ? `${v} ` : '') + verseText(tokens.get(v) ?? [])).join(' ');
		const ref = cite(book, ch.c, vs);
		const url = new URL(href(book.slug, ch.c, vs[0], vs.at(-1)), page.url.origin).href;
		navigator.clipboard?.writeText(withLink ? url : `“${text}” ${ref} (${book.canon ? 'WEB Classic' : 'BSB'})`).then(() => say(withLink ? 'Link copied' : `${ref} copied`), () => say('Your browser did not allow copying'));
	}

	/** The chosen verses as a square picture: shared where the device can share a file, else saved. */
	let making = $state(false);
	async function image() {
		if (making) return;
		making = true;
		try {
			const text = vs.map((v) => (vs.length > 1 ? `${v} ` : '') + verseText(tokens.get(v) ?? [])).join(' ');
			const blob = await draw({ text, ref: which, edition: book.canon ? 'World English Bible Classic' : 'Berean Standard Bible' });
			const name = `${book.slug}-${ch.c}-${vs[0]}${vs.length > 1 ? `-${vs.at(-1)}` : ''}.png`, file = new File([blob], name, { type: 'image/png' });
			if (navigator.canShare?.({ files: [file] })) {
				try { await navigator.share({ files: [file], title: which }); return; }
				catch (e) { if ((e as Error).name === 'AbortError') return; } // closed by the reader; any other refusal falls back to saving
			}
			const a = document.createElement('a');
			a.href = URL.createObjectURL(file); a.download = name; a.click();
			setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
			say(`Picture of ${which} saved`);
		} catch { say('The picture could not be made'); }
		finally { making = false; }
	}
	/** The wrong-word form, with the passage chosen and what this page shows for it. */
	const report = $derived(vs.length ? reportUrl({
		title: cite(book, ch.c, vs),
		where: `${new URL(href(book.slug, ch.c, vs[0], vs.at(-1)), page.url.origin).href} (${cite(book, ch.c, vs)}, ${book.canon ? 'World English Bible Classic' : 'Berean Standard Bible'})`,
		shows: vs.map((v) => (vs.length > 1 ? `${v} ` : '') + verseText(tokens.get(v) ?? [])).join(' ')
	}) : '');
	/* --- the book kept for reading offline ---------------------------------------- */
	let offline = $state(false), keptHere = $state(false), saving: [number, number] | null = $state(null);
	$effect(() => { const b = book; offline = can(); isKept(b).then((k) => { if (b === book) keptHere = k; }, () => {}); });
	async function save() {
		const b = book;
		saving = [0, 1];
		try { await keep(b, (d, o) => (saving = [d, o])); if (b === book) keptHere = true; say(`${b.name} kept for reading offline`); }
		catch { say('It could not all be kept. Check the connection and try again.'); }
		finally { saving = null; }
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
	function follow(u: Word['u'][0]) {
		const b = books[u[0]];
		study.seek = { slug: b.slug, c: u[1], v: u[2], o: u[3] };
		goto(href(b.slug, u[1], u[2]));
	}
	/** a word without a number still has its script */
	const lang = (g: string) => (/\p{Script=Greek}/u.test(g) ? 'grc' : 'hbo');
	const place = $derived(w ? inOriginal(tokens.get(w.at.v) ?? []).findIndex((t) => t[7] === w.at.o) : -1);
	/* The strength of a reference is its readers' votes at OpenBible.info. Expanded shows them all. */
	type X = [number, number, number, number, number];
	function gather(x: Record<string, X[]>) {
		const seen = new Set<string>();
		return study.verses.flatMap((v) => x[`${ch.c}:${v}`] ?? []).sort((a, z) => z[4] - a[4]).filter((r) => { const k = r.slice(0, 3).join(); return !seen.has(k) && !!seen.add(k); });
	}
	const best = (refs: X[]) => { const strong = refs.filter((r) => r[4] >= 8); return strong.length ? strong.slice(0, 8) : refs.slice(0, 4); };
</script>

<div class="study" aria-live="polite">
	{#if w && !book.canon}
		<header class="sh">
			<button class="ib" onclick={() => (study.word = null)} aria-label="Back to {vs.length ? cite(book, ch.c, vs) : cite(book, ch.c)}"><Icon name="prev" size={14} /></button>
			<p>Word study</p>
			<button class="ib" onclick={clear} aria-label="Close the word study"><Icon name="x" size={14} /></button>
		</header>
		{#await entry}
			<p class="waiting"><span class="sprite lamp" aria-hidden="true"></span>Opening the lexicon…</p>
		{:then e}
			<section class="word">
				<p class="lemma" lang={lang(w.g)} dir="auto">{w.g.replace(/[׃׀.,;·:\s]+$/, '')}</p>
				<p class="tr">{w.tr || "Transliteration unavailable"}{#if w.e}{' '}<span class="quiet">· “{w.e}”</span>{/if}</p>
				<p class="where">as written in <a href={href(w.at.slug, w.at.c, w.at.v)}>{cite(bySlug.get(w.at.slug)!, w.at.c, [w.at.v])}</a></p>
				{#if place >= 0}<WordFacts {w} i={place} />{/if}
				<p class="quiet report"><a class="plain" rel="external" href={reportUrl({ title: `${cite(bySlug.get(w.at.slug)!, w.at.c, [w.at.v])}, ${w.g}`, where: `${new URL(href(w.at.slug, w.at.c, w.at.v), page.url.origin).href} (${cite(bySlug.get(w.at.slug)!, w.at.c, [w.at.v])})`, shows: [w.g, w.tr, w.e && `“${w.e}”`, w.m, w.s].filter(Boolean).join(' · ') })}>Report a wrong word here</a></p>
				{#if !w.s}<p class="quiet unnumbered">The source gives this word no Strong’s number, so it has no lexicon entry or concordance. Such words are mostly a preposition with an ending.</p>{/if}
			</section>
			{#if e}
				{const mine = $derived(e.u.find((u) => books[u[0]].slug === w.at.slug && u[1] === w.at.c && u[2] === w.at.v && u[3] === w.at.o))}
				{const sense = $derived(e.x && mine && mine[7] >= 0 ? e.x[mine[7]] : undefined)}
				<section class="lexical">
					<h3>Dictionary form</h3>
					<p class="headword"><span lang={lang(e.l)}>{e.l}</span> <i>{e.t}</i></p>
					<dl class="facts">
						<dt>Meaning</dt><dd>{sense ? sense[4] : e.gloss} · <a class="ref" href={sense ? '/sources#step-tagged' : '/sources#step'}>STEP Bible</a>{#if e.x}<span class="sub-line quiet">{sense ? `One of ${e.x.length} this number stands for` : `This number stands for ${e.x.length}; which one is meant here is not recorded`}</span>{/if}</dd>
						<dt>Class</dt><dd>{sense ? sense[3] : e.pos}</dd>
						<dt>Strong’s</dt><dd><span class="px-n">{w.s}</span></dd>
					</dl>
					<a class="btn entry-link" href="/word?s={w.s}">Open the full entry <Icon name="arrow" size={14} /></a>
				</section>
			{/if}
			{#if e}
				{const list = $derived(e.u.filter((u) => (only === -2 || u[5] === only) && (!inBook || u[0] === book.i)))}
				<Definition s={w.s} w={e} />
				<section class="conc">
					<h3>Concordance <span class="quiet">{list.length.toLocaleString('en')} {list.length === 1 ? 'use' : 'uses'}{inBook ? ` in ${book.name}` : ''}</span></h3>
					<div class="chips" role="group" aria-label="Translated as">
						<button class={[{ on: only === -2 }]} onclick={() => (only = -2)}>All</button>
						{#each e.r.slice(0, 7) as [r, n], i}<button class={[{ on: only === i }]} onclick={() => { only = i; limit = 12; }}>{r} <span>{n.toLocaleString('en')}</span></button>{/each}
						<button class={[{ on: inBook }]} aria-pressed={inBook} onclick={() => { inBook = !inBook; limit = 12; }}>This book</button>
					</div>
					<ol class="uses">
						{#each list.slice(0, limit) as u (u.join())}
							{const b = $derived(books[u[0]])}
							{const here = $derived(w.at.slug === b.slug && w.at.c === u[1] && w.at.v === u[2] && w.at.o === u[3])}
							<li class={[{ here }]}>
								<button onclick={() => follow(u)}>
									<span class="at">{cite(b, u[1], [u[2]])} <span lang={lang(w.g)} class="form">{e.f[u[4]]}</span></span>
									{#await bookText(b.slug)}<span class="kw quiet">…</span>{:then t}{const bits = $derived(kwic(t[u[1]]?.[u[2]] ?? '', u[8], u[5] >= 0 ? e.r[u[5]][0].length : 0))}<span class="kw">{bits[0]}{#if bits[1]}<mark>{bits[1]}</mark>{bits[2]}{/if}</span>{/await}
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
			<button class="btn" onclick={image} disabled={making} title="A square picture of {which} to share"><Icon name="download" size={14} />Picture</button>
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
			<p class="quiet report"><a class="plain" href={report} rel="external">Report a wrong word in {which}</a></p>
			{#if near.length}
				<ul class="near" aria-label="Other notes on these verses">
					{#each near as m (m.id)}<li><a class="plain" href={href(m.slug, m.c, m.vs[0], m.vs.at(-1))}>Note on {cite(book, m.c, m.vs)}</a><p>{m.note}</p></li>{/each}
				</ul>
			{/if}
			<p class="quiet hint">Shift-click a verse number to select a range. {#if vs.length === 1 && !book.canon}<kbd>W</kbd> goes to its words, where the arrow keys move and <kbd>Enter</kbd> studies one. {/if}<kbd>B</kbd> bookmarks, <kbd>N</kbd> writes a note. <a class="plain" href="/notes">Your notes</a></p>
		</div>
		{#if words.length && !book.canon}
			<section>
				<h3>Words <span class="quiet">{langName(words[0][6]?.[0] === 'H' ? 'hbo' : 'grc')}, in order</span></h3>
				<ul class="wlist" dir={words[0][6]?.[0] === 'H' ? 'rtl' : 'ltr'}>
					{#each words as t}
						<li><button onclick={() => pickWord(t, book.slug, ch.c, vs[0], ch.p)}>
							<span class="g" lang={t[6]?.[0] === 'H' ? 'hbo' : 'grc'}>{t[3].replace(/[׃׀.,;·:\s]+$/, '')}</span><span class="e" dir="ltr">{['', '–', '·', '?'][t[8]] || t[0]}</span>
						</button></li>
					{/each}
				</ul>
			</section>
		{/if}
		{#if !book.canon}{#await xr then x}
			{const refs = $derived(gather(x))}
			<section>
				<h3>Cross-references <span class="quiet">{refs.length}</span></h3>
				<p class="quiet"><a class="ref" href="/sources#xref">OpenBible</a> suggestions, ranked by votes</p>{#if refs.length}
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
		{/await}{/if}
		<section class="later">
			<h3>Coming to this panel</h3>
			<p class="quiet">Excerpts from the Fathers on this verse.</p>
		</section>
	{:else}
		<header class="sh"><p>{cite(book, ch.c)}</p></header>
		{#if offline}
			<section class="offline">
				<h3>Offline</h3>
				{#if saving}<p class="quiet" aria-live="off">Keeping {book.name}: {Math.floor((saving[0] / saving[1]) * 100)}%</p>
				{:else if keptHere}<p class="quiet">{book.name} is kept on this device, to read without a connection. <button class="plain" onclick={() => drop(book).then(() => { keptHere = false; say(`${book.name} no longer kept`); })}>Remove it</button></p>
				{:else}<p><button class="btn" onclick={save}><Icon name="download" size={14} />Keep {book.name} for offline</button></p><p class="quiet">Chapters you read are kept too, until the next update.</p>{/if}
			</section>
		{/if}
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
			<h3 class="lit"><span class="sprite lamp" style="--z:3" aria-hidden="true"></span>Study</h3>
			{#if book.canon}<p class="quiet">Choose a verse number to save a mark or copy a reference.</p>{:else}<p class="quiet">Choose a verse number for its cross-references and words, or any word for the {original} behind it, its forms and every place it occurs.</p>{/if}
		</section>
		<section>
			<h3>On paper</h3>
			<p class="quiet">The chapter in two columns, with its notes and your highlights, in the view you are reading. Choose Save as PDF in the print window for a file.</p>
			<p><button class="btn" onclick={() => print()}><Icon name="download" size={14} />Print or save as PDF</button></p>
		</section>
	{/if}
	<footer class="ed">
		{#if book.canon}<p>World English Bible Classic · 2020 · eBible.org</p>{:else}<p><b>Berean Standard Bible</b>, public domain. {original} from the Berean tables{ch.lang.includes('grc') ? ' (Nestle base text)' : ' (Westminster Leningrad Codex)'}. Lexicon <a href="https://www.stepbible.org" rel="external">STEP Bible</a>, CC BY{ch.lang.includes('grc') ? '' : ', with Strong’s definitions'}. Cross-references <a href="https://www.openbible.info/labs/cross-references/" rel="external">OpenBible.info</a>, CC BY. <a href="/sources">All sources</a></p>{/if}
	</footer>
</div>
