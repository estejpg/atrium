<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { page } from '$app/state';
	import { goto, replaceState } from '$app/navigation';
	import type { Snapshot } from '@sveltejs/kit';
	import Icon from '#lib/ui/Icon.svelte';
	import Spread from '#lib/ui/Spread.svelte';
	import Definition from '#lib/ui/Definition.svelte';
	import { prefs } from '#lib/prefs.svelte.ts';
	import { study } from '#lib/study.svelte.ts';
	import { marks } from '#lib/marks.svelte.ts';
	import { books, groups, bySlug, cite, href, htmlLang, type Book } from '#lib/bible.ts';
	import { search, englishOf, verseKey, LANGS, scriptOf, scopeName, inScope, markEnglish, markOriginal, noteMatches, type Lang, type Found, type Verse } from '#lib/search.ts';

	const STEP = 50;
	let q = $state(''), lang: Lang = $state('en'), scope = $state(''), shown = $state(STEP);
	let found = $state<Found | null>(null), busy = $state(false), failed = $state(false), answered = $state('');
	let entriesAll = $state(false);
	let english = $state<Map<string, string> | null>(null);
	let col: HTMLDivElement | undefined = $state(), field: HTMLInputElement | undefined = $state();

	const scopes = ['', 'ot', 'nt', ...groups.map((g) => g.id), ...books.filter((b) => !b.canon).map((b) => b.slug)];
	function fromAddress() {
		const p = new URL(location.href).searchParams;
		q = p.get('q') ?? '';
		const l = p.get('in');
		lang = LANGS.some(([x]) => x === l) ? (l as Lang) : 'en';
		scope = scopes.includes(p.get('s') ?? '') ? (p.get('s') ?? '') : '';
	}
	/** The address always says what is being searched, so it can be shared and Back comes back to it. */
	function address() {
		const u = new URL(location.href);
		for (const [k, v] of [['q', q.trim()], ['in', lang === 'en' ? '' : lang], ['s', scope]]) if (v) u.searchParams.set(k, v); else u.searchParams.delete(k);
		if (u.href !== location.href) replaceState(u.pathname + u.search, page.state);
	}

	let seq = 0, timer: ReturnType<typeof setTimeout>, want = 0, top = -1;
	async function run() {
		const my = ++seq;
		clearTimeout(timer);
		address();
		if (!q.trim()) { found = null; busy = false; return; }
		busy = true; failed = false;
		const asked = [q, lang, scope] as const; // what this run searches, though typing may go on while it does
		try {
			const [f, en] = await Promise.all([search(...asked), asked[1] === 'en' ? null : englishOf()]);
			if (my !== seq) return;
			found = f; english = en; shown = Math.max(want, STEP); want = 0; entriesAll = false; answered = asked.join('|');
			if (top >= 0) { await tick(); scroller()?.scrollTo(0, top); top = -1; }
		} catch { if (my === seq) failed = true; }
		finally { if (my === seq) busy = false; }
	}
	const scroller = () => (col && col.scrollHeight > col.clientHeight ? col : document.querySelector('main'));
	function typed() {
		const s = scriptOf(q);
		if (s && s !== lang) lang = s;
		clearTimeout(timer);
		timer = setTimeout(run, 140);
	}
	function choose(f: () => void) { f(); run(); }

	// on arrival, and whenever the address is changed from outside (the go-to box, Back)
	$effect(() => {
		page.url.search;
		untrack(() => {
			const was = [q, lang, scope].join('\u0000');
			fromAddress();
			if (!found || [q, lang, scope].join('\u0000') !== was) run();
			if (!q) tick().then(() => matchMedia('(pointer: fine)').matches && field?.focus());
		});
	});

	export const snapshot: Snapshot<{ top: number; shown: number }> = {
		capture: () => ({ top: scroller()?.scrollTop ?? 0, shown }),
		restore: (s) => { want = s.shown; top = s.top; }
	};

	/* --- showing ------------------------------------------------------------------ */
	const visible = $derived(found ? found.hits.slice(0, shown) : []);
	const byBookShown = $derived.by(() => {
		const out: { b: Book; hits: Verse[] }[] = [];
		for (const x of visible) { const b = books[x.b]; if (out.at(-1)?.b !== b) out.push({ b, hits: [] }); out.at(-1)!.hits.push(x); }
		return out;
	});
	const terms = $derived(found?.query.terms ?? []);
	const mine = $derived(found && !found.empty && terms.length ? marks.list.filter((m) => m.kind === 'note' && noteMatches(m.note!, terms) && inScope(bySlug.get(m.slug)!, scope)) : []);
	const translit = $derived(!!found && found.lang !== 'en' && terms.some((t) => t.tr));
	const langName = $derived(LANGS.find(([l]) => l === (found?.lang ?? lang))![1]);
	const examples: [string, string, Lang][] = [
		['love', 'a word', 'en'], ['faith hope', 'every word, in any order', 'en'], ['"in the beginning"', 'a phrase', 'en'], ['lov*', 'words that begin so', 'en'],
		['grace -law', 'leave a word out', 'en'], ['G26', 'a Strong’s number: every verse with that Greek or Hebrew word', 'en'],
		['λογος', 'Greek, with or without accents', 'grc'], ['logos', 'Greek, in Latin letters', 'grc'], ['אלהים', 'Hebrew, with or without vowel points', 'hbo'], ['elohim', 'Hebrew, in Latin letters', 'hbo']
	];
	function open(e: MouseEvent, x: Verse) {
		const l = found?.lemmas.get(verseKey(x))?.[0];
		if (!l || e.metaKey || e.ctrlKey || e.shiftKey) return;
		// a Strong's search: open the passage with that word in the study panel, as the concordance does
		e.preventDefault();
		study.seek = { slug: books[x.b].slug, c: x.c, v: x.v, o: l.o };
		goto(href(books[x.b].slug, x.c, x.v));
	}
</script>

<svelte:head><title>{q.trim() ? `${q.trim()} · ` : ''}Search · Atrium</title></svelte:head>

<div class="search-page">
	<div class="search-col" bind:this={col}>
		<div class="page find">
			<header class="find-head">
				<h1>Search</h1>
				<button class="ib only-wide" aria-label={prefs.right ? 'Hide where it occurs' : 'Show where it occurs'} aria-pressed={prefs.right} title="Where it occurs  ]" onclick={() => (prefs.right = !prefs.right)}><Icon name="right" /></button>
			</header>
			<form role="search" onsubmit={(e) => { e.preventDefault(); run(); }}>
				<label class="qbox">
					<Icon name="search" />
					<span class="vh">Search for</span>
					<input id="q" type="search" bind:this={field} bind:value={q} oninput={typed} placeholder="A word, a phrase in quotes, or G26" autocomplete="off" spellcheck="false" enterkeyhint="search" />
				</label>
			</form>
			<div class="filters">
				<div class="chips" role="radiogroup" aria-label="Language">
					{#each LANGS as [l, name]}<button role="radio" aria-checked={lang === l} class={[{ on: lang === l }]} onclick={() => choose(() => (lang = l))}>{name}</button>{/each}
				</div>
				<label class="scope"><span class="quiet">In</span>
					<select value={scope} onchange={(e) => choose(() => (scope = (e.target as HTMLSelectElement).value))}>
						<option value="">All of Scripture</option>
						{#each [['ot', 'Old Testament'], ['nt', 'New Testament']] as [t, name]}
							<optgroup label={name}>
								<option value={t}>All of the {name}</option>
								{#each groups.filter((g) => g.t === t) as g}<option value={g.id}>{g.name}</option>{/each}
							</optgroup>
						{/each}
						{#each groups as g}<optgroup label={g.name}>{#each g.books.filter((b) => !b.canon) as b}<option value={b.slug}>{b.name}</option>{/each}</optgroup>{/each}
					</select>
				</label>
			</div>

			<div class="status" role="status" data-for={answered} data-ms={found ? found.ms.toFixed(1) : undefined}>
				{#if failed}<p>The text could not be loaded. Check your connection and search again.</p>
				{:else if found && q.trim()}
					{#if found.entries.length}
						{#each found.entries as { s, w } (s)}
							<p class="lemma-line">Strong’s {s}{#if w}: <span lang={s[0] === 'H' ? 'hbo' : 'grc'}>{w.l}</span> <i>{w.t}</i>, “{w.gloss}”. <a class="plain" href="/word?s={s}">Full entry</a>{:else}: no such number in the lexicon{/if}</p>
						{/each}
					{/if}
					{#if found.empty}<p>Add a word to look for: a minus sign only leaves words out.</p>
					{:else if !found.all}<p>Nothing in the {langName} matches <b>{q.trim()}</b>.{#if found.lang !== 'en' && !scriptOf(q) && !translit} Try English.{/if}</p>
					{:else}
						<p><b>{found.hits.length.toLocaleString()}</b> {found.hits.length === 1 ? 'verse' : 'verses'} in {scopeName(scope)}{#if scope && found.all !== found.hits.length}{' '}<span class="quiet">· {found.all.toLocaleString()} in all of Scripture</span>{/if}{#if translit}{' '}<span class="quiet">· Latin letters search the transliteration</span>{/if}</p>
					{/if}
				{:else if busy}<p class="waiting"><span class="sprite lamp" aria-hidden="true"></span>Opening the text…</p>{/if}
			</div>

			{#each found?.entries ?? [] as { s, w } (s)}{#if w}<Definition {s} {w} />{/if}{/each}

			{#if found?.all}
				<details class="spread-inline">
					<summary>Where it occurs</summary>
					<Spread byBook={found.byBook} {scope} pick={(s) => choose(() => (scope = s))} />
				</details>
			{/if}

			{#if found?.lexicon.length}
				<section class="lex-found">
					<h2>In the lexicon <span class="quiet">{found.lexicon.length.toLocaleString()}</span></h2>
					<ul>{#each found.lexicon.slice(0, entriesAll ? 200 : 4) as e (e.s)}<li><a href="/search?q={e.s}{lang === 'en' ? '' : `&in=${lang}`}"><span class="lx" lang={e.s[0] === 'H' ? 'hbo' : 'grc'}>{e.l}</span> <i>{e.t}</i> <span>{e.gloss}</span> <span class="quiet">{e.s} · {e.n.toLocaleString()} {e.n === 1 ? 'use' : 'uses'}</span></a></li>{/each}</ul>
					{#if found.lexicon.length > 4 && !entriesAll}<button class="plain" onclick={() => (entriesAll = true)}>{found.lexicon.length > 200 ? 'The first 200' : `All ${found.lexicon.length}`} in the lexicon</button>{/if}
				</section>
			{/if}

			{#if mine.length}
				<section class="mine-found">
					<h2>In your notes <span class="quiet">{mine.length}</span></h2>
					<ul>{#each mine.slice(0, 6) as m (m.id)}<li><a href={href(m.slug, m.c, m.vs[0], m.vs.at(-1))}><span class="at">{cite(bySlug.get(m.slug)!, m.c, m.vs)}</span><span class="nt">{m.note}</span></a></li>{/each}</ul>
					{#if mine.length > 6}<a class="plain" href="/notes">All {mine.length} in your notes</a>{/if}
				</section>
			{/if}

			{#if found && !found.empty}
				{#each byBookShown as g (g.b.slug + g.hits[0].c + '.' + g.hits[0].v)}
					<section class="hits-book">
						<h2>{g.b.name} <span class="quiet">{found.byBook[g.b.i]}</span></h2>
						<ol class="hits">
							{#each g.hits as x (verseKey(x))}
								{const lemma = $derived(found.lemmas.get(verseKey(x)))}
								<li>
									<a href={href(g.b.slug, x.c, x.v)} onclick={(e) => open(e, x)}>
										<span class="at">{cite(g.b, x.c, [x.v])}</span>
										{#if found.lang === 'en'}
											<span class="hx">{#each markEnglish(x.text, terms, lemma) as s}{#if s.m}<mark>{s.t}</mark>{:else}{s.t}{/if}{/each}</span>
										{:else}
											<span class="hx orig" lang={htmlLang(found.lang)} dir={found.lang === 'hbo' ? 'rtl' : 'ltr'}>{#each markOriginal(x, terms, lemma) as w, i}{#if w.m}<mark>{w.t}</mark>{:else}{w.t}{/if}{w.sp && i < x.words!.length - 1 ? ' ' : ''}{/each}</span>
											{#if english?.get(verseKey(x))}<span class="hx-en">{english.get(verseKey(x))}</span>{/if}
										{/if}
									</a>
								</li>
							{/each}
						</ol>
					</section>
				{/each}
				{#if found.hits.length > shown}
					<button class="btn more-hits" onclick={() => (shown += STEP)}>Show {Math.min(STEP, found.hits.length - shown)} more <span class="quiet">of {(found.hits.length - shown).toLocaleString()} left</span></button>
				{/if}
			{/if}

			{#if !q.trim()}
				<section class="how">
					<h2>What you can type</h2>
					<dl>
						{#each examples as [ex, what, l]}
							<div><dt><button class="plain" lang={l === 'en' || /^[a-z]+$/.test(ex) ? 'en' : htmlLang(l)} onclick={() => { q = ex; lang = l; run(); }}>{ex}</button></dt><dd class="quiet">{what}</dd></div>
						{/each}
					</dl>
					<p class="quiet">Search reads the Berean Standard Bible and the Greek and Hebrew beneath it, all of it, every time: counts are exact. The lexicon is searched with it, by Greek or Hebrew word, in Latin letters or by meaning, and so are your own notes.</p>
				</section>
			{/if}
		</div>
	</div>
	<aside class="side" aria-label="Where it occurs">
		<header class="sh"><p>Where it occurs</p></header>
		{#if found?.all}
			<Spread byBook={found.byBook} {scope} pick={(s) => choose(() => (scope = s))} />
		{:else}
			<p class="quiet">A search shows here how often it occurs in each book. Choose a book or a section to search only there.</p>
		{/if}
	</aside>
</div>
