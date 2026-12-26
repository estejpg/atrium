<script lang="ts">
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { goto, afterNavigate } from '$app/navigation';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import Icon from './Icon.svelte';
	import Contents from './Contents.svelte';
	import { groups, parse, href, findBooks, chapterName, bySlug, CANON, type Book } from '#lib/bible.ts';
	import { shelves, byId, at, toc, ICONS, type Work } from '#lib/works.ts';
	import { named, shelved, cited, titled, type Hit } from '#lib/find.ts';
	import { place } from '#lib/prefs.svelte.ts';
	import { ui } from '#lib/study.svelte.ts';

	let { drawer = false }: { drawer?: boolean } = $props();

	const slug = $derived(page.params.book);
	const ch = $derived(+(page.params.chapter ?? 0));
	const current = $derived(slug ? bySlug.get(slug) : undefined);
	const work = $derived(page.params.work ? byId.get(page.params.work) : undefined);
	const path = $derived(page.url.pathname);

	const testaments = [
		{ id: 'ot', name: 'Old Testament', groups: groups.filter((g) => g.t === 'ot') },
		{ id: 'nt', name: 'New Testament', groups: groups.filter((g) => g.t === 'nt') }
	];
	/* A shelf of a few works shows them all at once under quiet headings. A longer one opens a group at a time, and gathers
	   three or more works by one author under his name. */
	type Item = { work: Work } | { author: string; id: string; works: Work[] };
	const tree = shelves.map((s) => {
		const few = s.groups.reduce((n, g) => n + g.works.length, 0) <= 12;
		return { ...s, few, groups: s.groups.map((g) => {
			const ws = g.works.map((id) => byId.get(id)!), items: Item[] = [];
			for (const w of ws) {
				const by = w.author && !few && ws.length > 5 ? ws.filter((x) => x.author === w.author) : [];
				if (by.length < 3) items.push({ work: w });
				else if (by[0] === w) items.push({ author: w.author!, id: `${s.id}/${g.name}/${w.author}`, works: by });
			}
			return { name: g.name, id: `${s.id}/${g.name}`, items, works: ws };
		}) };
	});
	const all = [...testaments.map((s) => s.id), ...groups.map((g) => g.id), ...tree.flatMap((s) => [s.id, ...s.groups.flatMap((g) => [g.id, ...g.items.flatMap((x) => ('id' in x ? [x.id] : []))])])];
	const ms = (n: number) => (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : n);
	let open: Record<string, boolean> = $state({ ot: true, nt: true });

	// where you are is always open; the book you came from folds away, as a work's contents do
	let list: HTMLUListElement | undefined = $state(), was = '';
	$effect.pre(() => {
		const b = current, w = work, shelf = page.route.id === '/shelf/[id]' ? page.params.id : '';
		untrack(() => {
			if (was && was !== b?.slug) open['b:' + was] = false;
			if (b && was !== b.slug) open[b.group] = open['b:' + b.slug] = open[groups.find((g) => g.id === b.group)!.t] = true;
			was = b?.slug ?? '';
			if (shelf) open[shelf] = true;
			if (w) {
				// listed on two shelves: stay on the one that is open
				const spots = tree.flatMap((s) => s.groups.filter((g) => g.works.includes(w)).map((g) => [s.id, ...(s.few ? [] : [g.id]), ...g.items.flatMap((x) => ('id' in x && x.works.includes(w) ? [x.id] : []))]));
				const spot = spots.find((ids) => ids.every((id) => open[id])) ?? spots.find((ids) => ids[0] === w.shelf) ?? spots[0];
				for (const id of spot ?? []) open[id] = true;
			}
		});
	});
	// the row that was pressed keeps its place on the screen while the last work folds away above it, and keeps the focus if a key
	// pressed it. (After a click the focus goes to the page, whose keys turn it.)
	let pressed: { row: HTMLElement; top: number; key: boolean } | null = null;
	function press(e: MouseEvent) {
		const row = (e.target as HTMLElement).closest<HTMLElement>('a, button');
		pressed = row && { row, top: row.getBoundingClientRect().top, key: e.detail === 0 };
	}
	function hold(p: NonNullable<typeof pressed>, until: number) {
		if (!list || !p.row.isConnected) return;
		list.scrollTop += p.row.getBoundingClientRect().top - p.top;
		if (performance.now() < until) requestAnimationFrame(() => hold(p, until));
	}
	afterNavigate(() => { const p = pressed; pressed = null; if (p?.key && p.row.isConnected) p.row.focus({ preventScroll: true }); });
	// and where you are is in sight
	$effect(() => {
		path; const t = list;
		if (!t) return;
		if (pressed) hold(pressed, performance.now() + ms(240));
		if (!(slug || work)) return;
		const timer = setTimeout(() => {
			const row = t.querySelector<HTMLElement>('.inside [aria-current="page"]') ?? t.querySelector<HTMLElement>('.row.here, .row[aria-current]');
			if (!row) return;
			const a = row.getBoundingClientRect(), v = t.getBoundingClientRect();
			if (a.top < v.top + 34 || a.bottom > v.bottom - (slug ? 150 : 60)) t.scrollTop += a.top - v.top - v.height / 3;
		}, ms(240) + 40);
		return () => clearTimeout(timer);
	});

	/* --- finding ------------------------------------------------------------------- */
	let q = $state(''), searching = $state(false), field: HTMLInputElement | undefined = $state();
	const target = $derived(q.trim() ? parse(q) : null);
	const books = $derived(q.trim() ? findBooks(q.replace(/\s+\d.*$/, '')).slice(0, 6) : []);
	let found = $state<{ places: Hit[]; works: Hit[]; titles: Hit[]; more: number } | null>(null);
	let seq = 0;
	$effect(() => {
		const s = q.trim(), my = ++seq;
		if (!s) { found = null; return; }
		const ws = [...shelved(s), ...named(s)];
		const wait = setTimeout(async () => {
			const [places, t] = await Promise.all([cited(s), titled(s, 20)]).catch(() => [[], { hits: [], all: 0 }] as [Hit[], { hits: Hit[]; all: number }]);
			if (my === seq) found = { places, works: ws.slice(0, 12), titles: t.hits, more: t.all - t.hits.length };
		}, found ? 80 : 0);
		return () => clearTimeout(wait);
	});
	const none = $derived(!!found && !target?.c && !books.length && !found.places.length && !found.works.length && !found.titles.length);
	const first = $derived(target?.c ? href(target.b.slug, target.c, target.v1, target.v2) : (found?.places[0] ?? (books.length ? undefined : (found?.works[0] ?? found?.titles[0])))?.href ?? (books[0] && href(books[0].slug, 1)));
	const go = (u: string) => { shut(); if (u[0] === '/') goto(u); else location.assign(u); };
	function shut() { q = ''; searching = false; ui.drawer = false; }
	const chapters = (b: Book) => Array.from({ length: b.ch }, (_, i) => i + 1);

	/* --- keys: the arrows move through the rows, right opens or goes in, left closes or goes out ------- */
	function keys(e: KeyboardEvent) {
		if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key) || e.altKey || e.metaKey || e.ctrlKey || !list) return;
		const rows = [...list.querySelectorAll<HTMLElement>('a, button')], me = (e.target as HTMLElement).closest<HTMLElement>('a, button'), i = rows.indexOf(me!);
		if (!me || i < 0) return;
		e.preventDefault(); // so that a page does not turn
		const grid = me.closest('.chs'), state = me.getAttribute('aria-expanded');
		let to: HTMLElement | undefined;
		if (e.key === 'Home') to = rows[0];
		else if (e.key === 'End') to = rows.at(-1);
		else if (grid && /Up|Down/.test(e.key)) {
			const r = me.getBoundingClientRect(), d = e.key === 'ArrowDown' ? 1 : -1;
			to = [...grid.querySelectorAll<HTMLElement>('a')].filter((x) => Math.abs(x.getBoundingClientRect().left - r.left) < 4 && (x.getBoundingClientRect().top - r.top) * d > 4).at(d > 0 ? 0 : -1) ?? (d > 0 ? rows.slice(i).find((x) => x.closest('.chs') !== grid) : rows.slice(0, i).reverse().find((x) => x.closest('.chs') !== grid));
		}
		else if (e.key === 'ArrowDown') to = rows[i + 1];
		else if (e.key === 'ArrowUp') to = rows[i - 1];
		else if (e.key === 'ArrowRight') { if (state === 'false') me.click(); else if (grid || state === 'true') to = rows[i + 1]; }
		else if (state === 'true') me.click();
		else if (grid && me !== grid.querySelector('a')) to = rows[i - 1];
		else to = me.closest('li')?.parentElement?.closest('li')?.querySelector<HTMLElement>('a, button') ?? undefined;
		to?.focus();
	}
</script>

{#snippet box(id: string)}<span class={['box', { open: open[id] }]} aria-hidden="true"></span>{/snippet}
{#snippet grid(b: Book)}<div class="chs" role="group" aria-label="Chapters of {b.name}">{#each chapters(b) as c}<a href={href(b.slug, c)} aria-label="{b.name} {c}" aria-current={slug === b.slug && ch === c ? 'page' : undefined} onclick={shut}>{c}</a>{/each}</div>{/snippet}
{#snippet row(w: Work, depth: number, by = true)}
	<li class={{ opened: work === w && w.n !== 1 }}>
		<a class={['row', { here: work === w && w.n !== 1 }]} href={at(w)} aria-current={path === at(w) ? 'page' : undefined} onclick={shut}><Icon name={ICONS[w.shelf]} size={14} /><span>{w.title}{#if by && w.author}<small class="by">{w.author}</small>{/if}{#if !w.eds.length}<small class="by">{w.out ? 'official links' : 'not kept here'}</small>{/if}</span></a>
		{#if work === w && w.n !== 1}
			<div class="inside" style="--in:{depth}" transition:slide={{ duration: ms(200), easing: cubicOut }}>
				{#await toc(w.id) then nodes}<Contents {w} {nodes} here={page.params.page ?? ''} {shut} />{:catch}<p class="quiet">The contents could not be loaded.</p>{/await}
			</div>
		{/if}
	</li>
{/snippet}
{#snippet hits(name: string, hs: Hit[])}
	{#if hs.length}
		<li class="set">
			<p class="quiet">{name}</p>
			{#each hs as h (h.href)}<a class="row" href={h.href} rel={h.out ? 'external noopener' : undefined} onclick={shut}><span>{h.label}{#if h.sub}<small>{h.sub}</small>{/if}</span></a>{/each}
		</li>
	{/if}
{/snippet}

<div class="brand">
	<a href="/" class="mark" aria-label="Atrium, home" onclick={shut}><svg viewBox="0 0 16 16" width="26" height="26" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M7 1h2v1H7zM5 2h6v1H5zM3 3h10v1H3zM1 4h14v1H1zM2 6h3v1H2zM11 6h3v1h-3zM6 6h4v1H6zM3 7h1v6H3zM12 7h1v6h-1zM6 7h1v6H6zM9 7h1v6H9zM2 13h3v1H2zM11 13h3v1h-3zM6 13h1v1H6zM9 13h1v1H9zM1 14h14v1H1z" /></svg></a>
	{#if drawer}<button class="ib" aria-label="Close the library" onclick={() => (ui.drawer = false)}><Icon name="x" /></button>{/if}
</div>
<p class="about"><b>Atrium</b> is a library of classic Christian texts, set for reading and study.</p>
{#if place.last?.slug && bySlug.get(place.last.slug)}
	{const b = $derived(bySlug.get(place.last.slug)!)}
	{const c = $derived(place.last.c)}
	{#if !(slug === b.slug && ch === c)}
		<a class="btn" href={href(b.slug, c, place.last.v)} onclick={shut}>Continue {chapterName(b, c)} <Icon name="arrow" size={14} /></a>
	{/if}
{:else if place.last?.work && byId.get(place.last.work)}
	{const w = $derived(byId.get(place.last.work)!)}
	{const to = $derived(at(w, place.last.page))}
	{#if path !== to}<a class="btn" href={at(w, place.last.page, place.last.at)} title={place.last.name} onclick={shut}><span class="cut">Continue {place.last.name}</span> <Icon name="arrow" size={14} /></a>{/if}
{/if}

<nav aria-label="Library" class="nav">
	<div class={['controls', { searching }]}>
		<button class="ib" aria-label="Open every section" title="Open every section" onclick={() => all.forEach((id) => (open[id] = true))}><Icon name="expand" /></button>
		<button class="ib" aria-label="Close every section" title="Close every section" onclick={() => (open = {})}><Icon name="collapse" /></button>
		<button class="ib" aria-label="Find in the library" title="Find in the library" aria-expanded={searching} onclick={() => { searching = !searching; q = ''; if (searching) field?.focus(); }}><Icon name="search" /></button>
		<form onsubmit={(e) => { e.preventDefault(); if (first) go(first); }}><input bind:this={field} bind:value={q} aria-label="Find a book, a work or a title, or type a reference" placeholder="John 1:14, Didache" tabindex={searching ? 0 : -1} autocomplete="off" spellcheck="false" onkeydown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); q = ''; searching = false; } }} /></form>
	</div>
	{#if target?.c}<button class="jump" onclick={() => go(href(target.b.slug, target.c!, target.v1, target.v2))}><Icon name="arrow" size={14} />{chapterName(target.b, target.c)}{target.v1 ? `:${target.v1}${target.v2 ? `–${target.v2}` : ''}` : ''}<kbd>Enter</kbd></button>{/if}
	<p class={none ? 'quiet' : 'vh'} role="status">{none ? 'Nothing by that name.' : found ? `${books.length + found.places.length + found.works.length + found.titles.length} found` : ''}</p>

	<!-- The arrow keys are an addition: every row is a link or a button of its own. -->
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<ul class={['tree', { finding: !!q.trim() }]} bind:this={list} onkeydown={keys} onclickcapture={press}>
		{#if q.trim()}
			{#if books.length}
				<li class="set"><p class="quiet">Scripture</p>
					<ul>{#each books as b (b.slug)}<li>
						{#if b.ch === 1}<a class="row" href={href(b.slug, 1)} onclick={shut}><span>{b.name}</span></a>
						{:else}<button class="row" aria-expanded={books.length < 3 || !!open['b:' + b.slug]} onclick={() => (open['b:' + b.slug] = !open['b:' + b.slug])}><span>{b.name}</span></button>{#if books.length < 3 || open['b:' + b.slug]}{@render grid(b)}{/if}{/if}
					</li>{/each}</ul>
				</li>
			{/if}
			{#if found}{@render hits('Passages', found.places)}{@render hits('Works', found.works)}{@render hits('Titles', found.titles)}
				{#if found.more > 0}<li><p class="quiet">And {found.more} more titles.</p></li>{/if}{/if}
		{:else}
			<li><a class="row" href="/" aria-current={path === '/' ? 'page' : undefined} onclick={shut}><Icon name="home" size={14} /><span>Home</span></a></li>
			<li><a class="row" href="/search" aria-current={path === '/search' ? 'page' : undefined} onclick={shut}><Icon name="search" size={14} /><span>Search</span></a></li>
			<li><a class="row" href="/word" aria-current={page.url.pathname === '/word' ? 'page' : undefined} onclick={shut}><Icon name="lexicon" size={14} /><span>Lexicon</span></a></li>
			<li><a class="row" href="/early/didache/lake-1912/1" aria-current={path === '/early/didache/lake-1912/1' ? 'page' : undefined} onclick={shut}><Icon name="lamp" size={14} /><span>Didache I.1 · Lake excerpt</span></a></li>
			<li><a class="row" href="/notes" aria-current={path === '/notes' ? 'page' : undefined} onclick={shut}><Icon name="bookmark" size={14} /><span>Your notes</span></a></li>
			{#each testaments as s (s.id)}
				<li>
					<button class="row top" aria-expanded={!!open[s.id]} onclick={() => (open[s.id] = !open[s.id])}>{@render box(s.id)}<span>{s.name}</span></button>
					{#if open[s.id]}
						<ul transition:slide={{ duration: ms(220), easing: cubicOut }}>
							{#each s.groups as g (g.id)}
								<li>
									<button class="row" aria-expanded={!!open[g.id]} onclick={() => (open[g.id] = !open[g.id])}>{@render box(g.id)}<span>{g.name}</span></button>
									{#if open[g.id]}
										<ul transition:slide={{ duration: ms(200), easing: cubicOut }}>
											{#each g.books as b (b.slug)}
												<li>
													{#if b.ch === 1}
														<a class="row" href={href(b.slug, 1)} aria-current={slug === b.slug ? 'page' : undefined} onclick={shut}><Icon name="book" size={14} /><span>{b.name}{@render canon(b)}</span></a>
													{:else}
														<button class={['row', { here: slug === b.slug }]} aria-expanded={!!open['b:' + b.slug]} onclick={() => (open['b:' + b.slug] = !open['b:' + b.slug])}><Icon name="book" size={14} /><span>{b.name}{@render canon(b)}</span></button>
														{#if open['b:' + b.slug]}<div transition:slide={{ duration: ms(180), easing: cubicOut }}>{@render grid(b)}</div>{/if}
													{/if}
												</li>
											{/each}
										</ul>
									{/if}
								</li>
							{/each}
						</ul>
					{/if}
				</li>
			{/each}
			{#each tree as s, i (s.id)}
				<li class={{ first: !i }}>
					<button class="row top" aria-expanded={!!open[s.id]} onclick={() => (open[s.id] = !open[s.id])}>{@render box(s.id)}<span>{s.name}</span></button>
					{#if open[s.id]}
						<ul transition:slide={{ duration: ms(220), easing: cubicOut }}>
							{#each s.groups as g (g.id)}
								{#if s.few}
									{#if s.groups.length > 1}<li class="label"><p>{g.name}</p></li>{/if}
									{#each g.works as w (w.id)}{@render row(w, 1)}{/each}
								{:else}
									<li>
										<button class="row" aria-expanded={!!open[g.id]} onclick={() => (open[g.id] = !open[g.id])}>{@render box(g.id)}<span>{g.name}</span></button>
										{#if open[g.id]}
											<ul transition:slide={{ duration: ms(200), easing: cubicOut }}>
												{#each g.items as x ('id' in x ? x.id : x.work.id)}
													{#if 'id' in x}
														<li>
															<button class="row" aria-expanded={!!open[x.id]} onclick={() => (open[x.id] = !open[x.id])}>{@render box(x.id)}<span>{x.author}</span></button>
															{#if open[x.id]}<ul transition:slide={{ duration: ms(180), easing: cubicOut }}>{#each x.works as w (w.id)}{@render row(w, 3, false)}{/each}</ul>{/if}
														</li>
													{:else}{@render row(x.work, 2)}{/if}
												{/each}
											</ul>
										{/if}
									</li>
								{/if}
							{/each}
							<li><a class="row why" href="/shelf/{s.id}" aria-current={path === `/shelf/${s.id}` ? 'page' : undefined} onclick={shut}><span>View the whole shelf</span></a></li>
						</ul>
					{/if}
				</li>
			{/each}
		{/if}
	</ul>
</nav>
{#snippet canon(b: Book)}{#if b.canon}<small>{CANON[b.canon]?.mark}</small>{/if}{/snippet}

<div class="foot">
	<a class="ib" href="/sources" aria-label="Sources and licences" title="Sources and licences" onclick={shut}><Icon name="info" /></a>
	<button class="ib" aria-label="Go to a passage" title="Go to a passage  ⌘K" onclick={() => { ui.drawer = false; ui.palette = true; }}><Icon name="keys" /></button>
</div>
