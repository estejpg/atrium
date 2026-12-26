<script lang="ts">
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { goto, replaceState } from '$app/navigation';
	import Icon from '#lib/ui/Icon.svelte';
	import Spread from '#lib/ui/Spread.svelte';
	import Definition from '#lib/ui/Definition.svelte';
	import { word, bookText, parsingWords, type Word } from '#lib/data.ts';
	import { books, bySlug, cite, href, kwic } from '#lib/bible.ts';
	import { lookup, parse, commonest, scriptOf, inScope, scopeName, type Entry, type Lang } from '#lib/search.ts';
	import { study, ui } from '#lib/study.svelte.ts';

	/* The address holds the whole question: /word?s=G25&as=loved&form=…&code=…&sense=…&in=john */
	type Ask = { s: string; as: string; form: string; code: string; sense: string; in: string };
	const KEYS = ['s', 'as', 'form', 'code', 'sense', 'in'] as const;
	const read = (u: { searchParams: { get(k: string): string | null } }): Ask => Object.fromEntries(KEYS.map((k) => [k, u.searchParams.get(k) ?? ''])) as Ask;
	const none: Ask = { s: '', as: '', form: '', code: '', sense: '', in: '' };
	let ask: Ask = $state({ ...none });
	$effect(() => { if (ui.ready) { const a = read(page.url); untrack(() => { ask = a; limit = 40; }); } });
	const s = $derived(/^[GH]\d{1,4}[a-z]?$/i.test(ask.s) ? ask.s[0].toUpperCase() + ask.s.slice(1).replace(/^0+/, '').toLowerCase() : '');
	const lang = $derived(s[0] === 'H' ? 'hbo' : 'grc');
	const entry = $derived(s ? word(s) : null);

	function set(change: Partial<Ask>) {
		ask = { ...ask, ...change }; limit = 40;
		const u = new URL(location.href);
		for (const k of KEYS) ask[k] ? u.searchParams.set(k, ask[k]) : u.searchParams.delete(k);
		replaceState(u.pathname + u.search, page.state);
	}
	const flip = (k: keyof Ask, v: string) => set({ [k]: ask[k] === v ? '' : v });

	/* --- the uses that answer it -------------------------------------------- */
	let limit = $state(40), allForms = $state(false), allAs = $state(false);
	type Use = Word['u'][0];
	const NONE = 'no English of its own';
	const asOf = (e: Word, u: Use) => (u[5] < 0 ? NONE : e.r[u[5]][0]);
	/** Every filter but the ones named, so that a list shows how many each of its lines would leave. */
	function uses(e: Word, but: (keyof Ask)[] = []) {
		const on = (k: keyof Ask) => !!ask[k] && !but.includes(k);
		return e.u.filter((u) => (!on('as') || asOf(e, u) === ask.as) && (!on('form') || e.f[u[4]] === ask.form) && (!on('code') || e.p[u[6]] === ask.code) && (!on('sense') || (e.x && u[7] >= 0 && e.x[u[7]][0] === ask.sense)) && (!on('in') || inScope(books[u[0]], ask.in)));
	}
	function tally(us: Use[], key: (u: Use) => string): [string, number][] {
		const m = new Map<string, number>();
		for (const u of us) { const k = key(u); m.set(k, (m.get(k) ?? 0) + 1); }
		return [...m].sort((a, z) => z[1] - a[1]);
	}
	const byBook = (us: Use[]) => { const n = books.map(() => 0); for (const u of us) n[u[0]]++; return n; };
	const verses = (us: Use[]) => new Set(us.map((u) => u.slice(0, 3).join())).size;
	const filtered = $derived(KEYS.slice(1).some((k) => ask[k]));

	function follow(u: Use) { const b = books[u[0]]; study.seek = { slug: b.slug, c: u[1], v: u[2], o: u[3] }; }
	async function save(e: Word, us: Use[]) {
		const says = await parsingWords(), q = (x: string) => `"${x.replace(/"/g, '""')}"`;
		const rows = [['reference', 'strongs', 'form', 'parsing', 'parsing in words', 'BSB rendering', 'verse (Berean Standard Bible)']];
		for (const u of us) { const b = books[u[0]]; rows.push([cite(b, u[1], [u[2]]), s, e.f[u[4]], e.p[u[6]], says[e.p[u[6]]] ?? '', u[5] < 0 ? '' : e.r[u[5]][0], (await bookText(b.slug))[u[1]]?.[u[2]] ?? '']); }
		const a = document.createElement('a');
		a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' }));
		a.download = `atrium-${s}${filtered ? '-selection' : ''}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
	}
	const step = (d: number) => `${s[0]}${+s.slice(1).replace(/\D/g, '') + d}`;

	/* --- the front of the lexicon --------------------------------------------- */
	let q = $state('');
	const typed = $derived(q.trim());
	const straight = $derived(/^[GH]\d{1,4}$/i.test(typed));
	const LANGS: Lang[] = ['grc', 'hbo'];
	async function find(t: string): Promise<Entry[]> {
		const l = scriptOf(t);
		if (l) return lookup(parse(t, l).terms, l);
		const seen = new Map<string, Entry>();
		for (const e of (await Promise.all([lookup(parse(t, 'en').terms, 'en'), ...LANGS.map((x) => lookup(parse(t, x).terms, x))])).flat()) seen.set(e.s, e);
		return [...seen.values()];
	}
</script>

<svelte:head>
	<title>{s ? `${s} · Lexicon` : 'Lexicon'} · Atrium</title>
	<meta name="description" content="Every Hebrew, Aramaic and Greek word of the Bible by Strong’s number: its forms, meanings, renderings and every place it occurs." />
</svelte:head>

{#snippet line(e: Entry)}<li><a href="/word?s={e.s}"><span class="px-n">{e.s}</span><span class="lx" lang={e.s[0] === 'H' ? 'hbo' : 'grc'}>{e.l}</span><i>{e.t}</i><span class="gl">{e.gloss}</span><span class="px-n end">{e.n.toLocaleString('en')}</span></a></li>{/snippet}

{#if !s}
	<div class="page prose lexicon">
		<h1>Lexicon</h1>
		<p class="lede">Every Hebrew, Aramaic and Greek word of the Bible, with each place it occurs.</p>
		<form class="qbox" role="search" onsubmit={(e) => { e.preventDefault(); if (straight) goto(`/word?s=${typed.toUpperCase()}`); }}>
			<Icon name="search" />
			<input type="search" bind:value={q} aria-label="Find a word" placeholder="love, agapē, ἀγάπη, חֶסֶד or H2617" autocomplete="off" spellcheck="false" />
		</form>
		<div aria-live="polite">
			{#if typed}
				{#if straight}<ul class="index"><li><a href="/word?s={typed.toUpperCase()}"><span class="px-n">{typed.toUpperCase()}</span><span class="gl">Open this entry</span></a></li></ul>
				{:else}
					{#await find(typed)}<p class="waiting"><span class="sprite lamp" aria-hidden="true"></span>Looking through 13,876 entries…</p>
					{:then found}
						<p class="status">{found.length ? `${found.length.toLocaleString('en')} ${found.length === 1 ? 'entry' : 'entries'}, most used first` : 'No entry has that word. Try its dictionary form, or an English meaning.'}</p>
						<ul class="index">{#each found.slice(0, 60) as e (e.s)}{@render line(e)}{/each}</ul>
						{#if found.length > 60}<p class="quiet">The first 60 are shown. Add a letter or two to narrow it.</p>{/if}
					{:catch}<p class="status">The lexicon could not be loaded. Check your connection and try again.</p>{/await}
				{/if}
			{/if}
		</div>
		{#if !typed}
			<div class="two">
				{#each [['G', 'Greek'], ['H', 'Hebrew and Aramaic']] as [k, name]}
					<section><h2>Most used in {name}</h2>
						{#await ui.ready ? commonest(k as 'G' | 'H', 16) : new Promise<Entry[]>(() => {}) then list}<ul class="index">{#each list as e (e.s)}{@render line(e)}{/each}</ul>{/await}
					</section>
				{/each}
			</div>
		{/if}
	</div>
{:else}
	{#await entry}
		<div class="page"><p class="waiting"><span class="sprite lamp" aria-hidden="true"></span>Opening the lexicon…</p></div>
	{:then e}
		{#if !e}
			<div class="page prose"><h1>{s}</h1><p class="lede">No word in this library has that number. Strong’s list has gaps, and some of its numbers belong to words found only in other editions.</p><p><a class="btn" href="/word">Search the lexicon</a></p></div>
		{:else}
			{const now = $derived(uses(e))}
			{const as = $derived(tally(uses(e, ['as']), (u) => asOf(e, u)))}
			{const forms = $derived(tally(uses(e, ['form', 'code']), (u) => `${u[6]}.${u[4]}`))}
			{const most = $derived(as[0]?.[1] ?? 1)}
			<article class="page entry-page">
				<header class="eh-top">
					<p class="crumb"><a href="/word">Lexicon</a><span class="px-n">{s}</span><span class="grow"></span><a class="ib" href="/word?s={step(-1)}" aria-label="The number before"><Icon name="prev" /></a><a class="ib" href="/word?s={step(1)}" aria-label="The number after"><Icon name="next" /></a></p>
					<h1 {lang} dir="auto">{e.l}</h1>
					<p class="say"><i>{e.t}</i><span>{e.gloss}</span></p>
					<p class="quiet">{e.pos}{lang === 'hbo' ? ', Hebrew or Aramaic' : ', Greek'}</p>
					<nav class="jumps" aria-label="On this page">{#if e.x}<a href="#meanings">Meanings<span class="px-n">{e.x.length}</span></a>{/if}<a href="#dictionaries">Dictionaries</a><a href="#english">In the English<span class="px-n">{as.length}</span></a><a href="#forms">Forms<span class="px-n">{forms.length}</span></a><a href="#uses">Uses<span class="px-n">{e.u.length.toLocaleString('en')}</span></a></nav>
				</header>

				<div class="cols">
					<div class="main-col">
						{#if e.x}
							<section id="meanings"><h2>Meanings</h2>
								<p class="quiet">One Strong’s number, {e.x.length} words or people. STEPBible tells them apart, use by use{e.u.length > e.x.reduce((n, x) => n + x[5], 0) ? `; ${e.u.length - e.x.reduce((n, x) => n + x[5], 0)} of its ${e.u.length} uses are not told apart` : ''}.</p>
								<table class="tbl"><thead><tr><th>Form</th><th>Meaning</th><th>Class</th><th class="num">Uses</th></tr></thead><tbody>
									{#each e.x as [id, l, , pos, gloss, n]}<tr class={[{ on: ask.sense === id }]}><td><span {lang}>{l}</span></td><td><button class="pickline" aria-pressed={ask.sense === id} onclick={() => flip('sense', id)}>{gloss}</button></td><td class="quiet">{pos}</td><td class="num px-n">{n.toLocaleString('en')}</td></tr>{/each}
								</tbody></table>
							</section>
						{/if}

						<section id="dictionaries"><h2>Dictionaries</h2><Definition {s} w={e} open /></section>

						<section id="english"><h2>In the English</h2>
							<p class="quiet">How the Berean Standard Bible renders it. Choose one to see only those verses.</p>
							<ul class="bars">
								{#each allAs ? as : as.slice(0, 10) as [r, n]}<li><button class={[{ on: ask.as === r }]} aria-pressed={ask.as === r} style="--w:{n / most}" onclick={() => flip('as', r)}><span>{r}</span><span class="px-n">{n.toLocaleString('en')}</span></button></li>{/each}
							</ul>
							{#if as.length > 10}<button class="plain" onclick={() => (allAs = !allAs)}>{allAs ? 'Show fewer' : `Show all ${as.length}`}</button>{/if}
						</section>

						<section id="forms"><h2>Forms</h2>
							{#await parsingWords() then says}
								<table class="tbl"><thead><tr><th>Form</th><th>Parsing</th><th class="num">Uses</th></tr></thead><tbody>
									{#each allForms ? forms : forms.slice(0, 10) as [k, n] (k)}
										{const [p, f] = $derived(k.split('.').map(Number))}
										{const on = $derived(ask.form === e.f[f] && ask.code === e.p[p])}
										<tr class={[{ on }]}><td><button class="pickline" {lang} aria-pressed={on} onclick={() => set(on ? { form: '', code: '' } : { form: e.f[f], code: e.p[p] })}>{e.f[f]}</button></td><td>{(says[e.p[p]] ?? 'Not parsed in the source').replace(/ \| /g, ' · ')}</td><td class="num px-n">{n.toLocaleString('en')}</td></tr>
									{/each}
								</tbody></table>
								{#if forms.length > 10}<button class="plain" onclick={() => (allForms = !allForms)}>{allForms ? 'Show fewer' : `Show all ${forms.length}`}</button>{/if}
							{/await}
						</section>

					</div>
					<aside class="side-col" aria-label="Where it occurs">
						<h2>Where it occurs</h2>
						<Spread byBook={byBook(uses(e, ['in']))} scope={ask.in} pick={(x) => set({ in: x })} />
					</aside>
					<div class="main-col">
						<section id="uses" class="every" aria-live="polite"><h2>{filtered ? 'These uses' : 'Every use'}</h2>
							<p class="count"><b>{now.length.toLocaleString('en')}</b> {now.length === 1 ? 'use' : 'uses'} in {verses(now).toLocaleString('en')} {verses(now) === 1 ? 'verse' : 'verses'}{ask.in ? `, in ${scopeName(ask.in)}` : ''}</p>
							{#if filtered}
								<div class="chips" role="group" aria-label="Filters in use. Choose one to remove it.">
									{#if ask.sense && e.x}<button class="on" onclick={() => set({ sense: '' })}>{e.x.find((x) => x[0] === ask.sense)?.[4] ?? ask.sense} ×</button>{/if}
									{#if ask.as}<button class="on" onclick={() => set({ as: '' })}>“{ask.as}” ×</button>{/if}
									{#if ask.form}<button class="on" onclick={() => set({ form: '', code: '' })}><bdi {lang}>{ask.form}</bdi> ×</button>{/if}
									{#if ask.in}<button class="on" onclick={() => set({ in: '' })}>{bySlug.get(ask.in)?.name ?? scopeName(ask.in)} ×</button>{/if}
									<button onclick={() => set({ ...none, s: ask.s })}>Clear all</button>
								</div>
							{/if}
							<ol class="lines">
								{#each now.slice(0, limit) as u (u.join())}
									{const b = $derived(books[u[0]])}
									<li><a href={href(b.slug, u[1], u[2])} onclick={() => follow(u)}>
										<span class="at">{b.short || b.name} {u[1]}:{u[2]}</span>
										{#await bookText(b.slug)}<span class="kw quiet">…</span>{:then t}{const bits = $derived(kwic(t[u[1]]?.[u[2]] ?? '', u[8], u[5] >= 0 ? e.r[u[5]][0].length : 0))}<span class="kw">{bits[0]}{#if bits[1]}<mark>{bits[1]}</mark>{bits[2]}{/if}</span>{/await}
										<span class="form" {lang}>{e.f[u[4]]}</span>
									</a></li>
								{/each}
							</ol>
							<div class="acts">
								{#if now.length > limit}<button class="btn" onclick={() => (limit += 80)}>Show more <kbd>{now.length - limit}</kbd></button>{/if}
								{#if now.length}<button class="btn" onclick={() => save(e, now)}><Icon name="download" size={14} />Save as a table (CSV)</button>{/if}
							</div>
						</section>
					</div>
				</div>
				<p class="colophon">Words, numbers and parsing from the Berean tables (public domain). Lexicon by <a href="https://www.stepbible.org" rel="external">STEPBible</a> (CC BY 4.0){lang === 'hbo' ? ', Strong, and Brown, Driver and Briggs (public domain), marked up by Open Scriptures (CC BY 4.0)' : ''}. <a href="/sources">All sources</a></p>
			</article>
		{/if}
	{:catch}
		<div class="page"><p class="status">The lexicon could not be loaded. Check your connection and reload the page.</p></div>
	{/await}
{/if}
