<script lang="ts">
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import Icon from './Icon.svelte';
	import { groups, parse, href, findBooks, chapterName, bySlug, type Book } from '#lib/bible.ts';
	import { collections } from '#lib/catalog.ts';
	import { prefs, place } from '#lib/prefs.svelte.ts';
	import { ui } from '#lib/study.svelte.ts';

	let { drawer = false }: { drawer?: boolean } = $props();

	const slug = $derived(page.params.book);
	const ch = $derived(+(page.params.chapter ?? 0));
	const current = $derived(slug ? bySlug.get(slug) : undefined);

	const sections = [
		{ id: 'ot', name: 'Old Testament', groups: groups.filter((g) => g.t === 'ot') },
		{ id: 'nt', name: 'New Testament', groups: groups.filter((g) => g.t === 'nt') }
	];
	const all = [...sections.map((s) => s.id), ...groups.map((g) => g.id), ...collections.map((c) => c.id)];
	const ms = (n: number) => (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : n);
	let open: Record<string, boolean> = $state({ ot: true, nt: true });
	// where you are is always open; the book you came from folds away
	let tree: HTMLUListElement | undefined = $state(), was = '';
	$effect.pre(() => {
		if (!current) {
			const collection = collections.find((c) => c.works.some((w) => w.href === page.url.pathname));
			if (!collection) return;
			if (was) open['b:' + was] = false;
			open[collection.id] = true;
			was = '';
		} else {
			if (current.slug === was) return;
			const b = current;
			untrack(() => {
				if (was) open['b:' + was] = false;
				was = b.slug;
				open[b.group] = open['b:' + b.slug] = open[groups.find((g) => g.id === b.group)!.t] = true;
			});
		}
		setTimeout(() => {
			const row = tree?.querySelector<HTMLElement>('.row.here, .row[aria-current]');
			if (!row || !tree) return;
			const a = row.getBoundingClientRect(), t = tree.getBoundingClientRect();
			if (a.top < t.top || a.bottom > t.bottom - 150) tree.scrollTop += a.top - t.top - t.height / 3;
		}, ms(240));
	});

	let q = $state(''), searching = $state(false), field: HTMLInputElement | undefined = $state();
	const hit = $derived(q.trim() ? new Set(findBooks(q.replace(/\s+\d.*$/, '')).map((b) => b.slug)) : null);
	const workHit = (name: string) => !hit || name.toLowerCase().includes(q.trim().toLowerCase());
	const none = $derived(!!hit && !hit.size && !collections.some((c) => workHit(c.name) || c.works.some((w) => workHit(w.name))));
	const target = $derived(q.trim() ? parse(q) : null);

	const isOpen = (id: string) => (hit ? !id.startsWith('b:') : !!open[id]);
	const toggle = (id: string) => (open[id] = !open[id]);
	function go(e: SubmitEvent) {
		e.preventDefault();
		if (target) { goto(href(target.b.slug, target.c ?? 1, target.v1, target.v2)); shut(); }
	}
	function shut() { q = ''; searching = false; ui.drawer = false; }
	const chapters = (b: Book) => Array.from({ length: b.ch }, (_, i) => i + 1);
</script>

{#snippet box(id: string)}<span class={['box', { open: isOpen(id) }]} aria-hidden="true"></span>{/snippet}

<div class="brand">
	<a href="/" class="mark" aria-label="Atrium, home" onclick={shut}><svg viewBox="0 0 16 16" width="26" height="26" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M7 1h2v1H7zM5 2h6v1H5zM3 3h10v1H3zM1 4h14v1H1zM2 6h3v1H2zM11 6h3v1h-3zM6 6h4v1H6zM3 7h1v6H3zM12 7h1v6h-1zM6 7h1v6H6zM9 7h1v6H9zM2 13h3v1H2zM11 13h3v1h-3zM6 13h1v1H6zM9 13h1v1H9zM1 14h14v1H1z" /></svg></a>
	{#if drawer}<button class="ib" aria-label="Close the library" onclick={() => (ui.drawer = false)}><Icon name="x" /></button>{/if}
</div>
<p class="about"><b>Atrium</b> is a library of classic Christian texts, set for reading and study.</p>
{#if place.last && bySlug.get(place.last.slug)}
	{const b = $derived(bySlug.get(place.last.slug)!)}
	{#if !(slug === b.slug && ch === place.last.c)}
		<a class="btn" href={href(b.slug, place.last.c, place.last.v)} onclick={shut}>Continue {chapterName(b, place.last.c)} <Icon name="arrow" size={14} /></a>
	{/if}
{/if}

<nav aria-label="Library" class="nav">
	<div class={['controls', { searching }]}>
		<button class="ib" aria-label="Open every section" title="Open every section" onclick={() => all.forEach((id) => (open[id] = true))}><Icon name="expand" /></button>
		<button class="ib" aria-label="Close every section" title="Close every section" onclick={() => (open = {})}><Icon name="collapse" /></button>
		<button class="ib" aria-label="Find in the library" title="Find in the library" aria-expanded={searching} onclick={() => { searching = !searching; q = ''; if (searching) field?.focus(); }}><Icon name="search" /></button>
		<form onsubmit={go}><input bind:this={field} bind:value={q} aria-label="Find a book, or type a reference" placeholder="Book or John 1:14" tabindex={searching ? 0 : -1} onkeydown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); q = ''; searching = false; } }} /></form>
	</div>
	{#if target?.c}<button class="jump" onclick={() => { goto(href(target.b.slug, target.c!, target.v1, target.v2)); shut(); }}><Icon name="arrow" size={14} />{chapterName(target.b, target.c)}{target.v1 ? `:${target.v1}${target.v2 ? `–${target.v2}` : ''}` : ''}<kbd>Enter</kbd></button>{/if}
	{#if none}<p class="quiet">Nothing by that name.</p>{/if}

	<ul class="tree" bind:this={tree}>
		{#if !hit}<li><a class="row" href="/" aria-current={page.url.pathname === '/' ? 'page' : undefined} onclick={shut}><Icon name="home" size={14} /><span>Home</span></a></li>
			<li><a class="row" href="/search" aria-current={page.url.pathname === '/search' ? 'page' : undefined} onclick={shut}><Icon name="search" size={14} /><span>Search</span></a></li>
			<li><a class="row" href="/notes" aria-current={page.url.pathname === '/notes' ? 'page' : undefined} onclick={shut}><Icon name="bookmark" size={14} /><span>Your notes</span></a></li>{/if}
		{#each sections as s (s.id)}
			{#if !hit || s.groups.some((g) => g.books.some((b) => hit.has(b.slug)))}
				<li>
					<button class="row top" aria-expanded={isOpen(s.id)} onclick={() => toggle(s.id)}>{@render box(s.id)}<span>{s.name}</span></button>
					{#if isOpen(s.id)}
						<ul transition:slide={{ duration: ms(220), easing: cubicOut }}>
							{#each s.groups as g (g.id)}
								{const list = $derived(hit ? g.books.filter((b) => hit.has(b.slug)) : g.books)}
								{#if list.length}
									<li>
										<button class="row" aria-expanded={isOpen(g.id)} onclick={() => toggle(g.id)}>{@render box(g.id)}<span>{g.name}</span></button>
										{#if isOpen(g.id)}
											<ul transition:slide={{ duration: ms(200), easing: cubicOut }}>
												{#each list as b (b.slug)}
													<li>
														{#if b.ch === 1}
															<a class="row" href={href(b.slug, 1)} aria-current={slug === b.slug ? 'page' : undefined} onclick={shut}><Icon name="book" size={14} /><span>{b.name}</span></a>
														{:else}
															<button class={['row', { here: slug === b.slug }]} aria-expanded={isOpen('b:' + b.slug) || (!!hit && list.length < 3)} onclick={() => toggle('b:' + b.slug)}><Icon name="book" size={14} /><span>{b.name}</span></button>
															{#if isOpen('b:' + b.slug) || (hit && list.length < 3)}
																<div class="chs" transition:slide={{ duration: ms(180), easing: cubicOut }}>
																	{#each chapters(b) as c}<a href={href(b.slug, c)} aria-label="{b.name} {c}" aria-current={slug === b.slug && ch === c ? 'page' : undefined} onclick={shut}>{c}</a>{/each}
																</div>
															{/if}
														{/if}
													</li>
												{/each}
											</ul>
										{/if}
									</li>
								{/if}
							{/each}
						</ul>
					{/if}
				</li>
			{/if}
		{/each}
		{#each collections as c (c.id)}
			{const works = $derived(c.works.filter((w) => workHit(w.name) || workHit(c.name)))}
			{#if works.length}
				<li>
					<button class="row top" aria-expanded={isOpen(c.id)} onclick={() => toggle(c.id)}>{@render box(c.id)}<span>{c.name}</span></button>
					{#if isOpen(c.id)}
						<ul transition:slide={{ duration: ms(200), easing: cubicOut }}>
							{#each works as w}
								<li>
									{#if w.href}
										<a class="row" href={w.href} aria-current={page.url.pathname === w.href ? 'page' : undefined} onclick={shut}><Icon name={c.icon} size={14} /><span>{w.name}<small>{w.note}</small></span></a>
									{:else}
										<span class="row later"><Icon name={c.icon} size={14} /><span>{w.name}{#if w.note}<small>{w.note}</small>{/if}</span></span>
									{/if}
								</li>
							{/each}
							{#if works.some((w) => !w.href)}<li><a class="row why" href="/#{c.id}" onclick={shut}><span>Not in the library yet</span></a></li>{/if}
						</ul>
					{/if}
				</li>
			{/if}
		{/each}
	</ul>
</nav>

<div class="foot">
	<a class="ib" href="/sources" aria-label="Sources and licences" title="Sources and licences" onclick={shut}><Icon name="info" /></a>
	<button class="ib" aria-label="Go to a passage" title="Go to a passage  ⌘K" onclick={() => { ui.drawer = false; ui.palette = true; }}><Icon name="keys" /></button>
</div>
