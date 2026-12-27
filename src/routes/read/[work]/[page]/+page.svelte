<script lang="ts">
	import { goto, invalidate, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { tick, untrack } from 'svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Prefs from '#lib/ui/Prefs.svelte';
	import Passage from '#lib/ui/Passage.svelte';
	import Colophon from '#lib/ui/Colophon.svelte';
	import Preview from '#lib/ui/Preview.svelte';
	import { prefs, keepPlace, keepChoice, choice } from '#lib/prefs.svelte.ts';
	import { study, showPeek, hidePeek, leavePeek, ui, say } from '#lib/study.svelte.ts';
	import { libMarks, setLib, hueName, type LibMark } from '#lib/marks.svelte.ts';
	import { at, edName, pageName, placeName, passageName, plain, ref, refName, rows, setText, type Block, type Edition } from '#lib/works.ts';

	let { data } = $props();
	const { w, full, ed, beside, missing, main, side } = $derived(data);
	const texts = $derived(full.editions.filter((e) => e.kind !== 'notes'));
	const here = $derived([...main.up.filter((u) => u.short).map((u) => u.label), pageName(w, main)].filter(Boolean).join(', '));
	const title = $derived(main.title || (w.n === 1 ? w.title : main.label));
	const named = $derived([title, w.n === 1 || !main.title ? '' : here, w.n === 1 ? w.author : w.title].filter(Boolean).join(' · '));
	/** The edition's own heading, where it only says again what the title of the page says: the title stands for it. */
	const same = $derived.by(() => { const b = main.blocks[0]; return b?.k === 'h' && !(b.n && b.t) && [title, main.label].includes(plain(b.t || b.n || '')) ? b : undefined; });
	const body = $derived(same ? main.blocks.slice(1) : main.blocks);
	const levels = $derived([...new Set(main.blocks.filter((b) => b.k === 'h').map((b) => b.l ?? 2))].sort());
	const tag = (b: Block) => (b.k === 'h' ? `h${Math.min(6, 2 + levels.indexOf(b.l ?? 2))}` : b.k === 'q' ? 'blockquote' : 'p');
	const pairs = $derived(side ? rows(body, side.blocks) : null);
	const aligned = $derived(!pairs || pairs.length > 1 || body.length === 1);
	const isNumber = (n: string) => /^[\d.]+[a-z]?$|^[ivxlc]+$/i.test(n.replace(/[()[\].§\s]/g, ''));

	/* --- editions ---------------------------------------------------------------- */
	const options = $derived.by(() => {
		const has = w.eds.filter((e) => !full.editions.find((x) => x.id === e[0])?.lacks?.includes(main.id)), read = has.filter((e) => !e[3]);
		const both = read.flatMap((a, i) => [...read.slice(i + 1), ...has.filter((e) => e[3])].map((b) => [a[0], b[0]]));
		return { one: read.map((e) => [e[0], '']), both };
	});
	const value = $derived(`${ed.id} ${beside?.id ?? ''}`);
	const label = ([a, b]: string[]) => (b ? (options.both.length === 1 ? 'Side by side' : `${edName(w, a)} and ${edName(w, b)}`) : edName(w, a));
	let hold = '';
	async function pick(a: string, b: string) {
		hold = topmost(); // stay with the passage being read
		keepChoice(w.id, a, b);
		const u = new URL(location.href);
		for (const [k, v] of [['ed', a === texts[0].id ? '' : a], ['with', b]]) if (v) u.searchParams.set(k, v); else u.searchParams.delete(k);
		await goto(u.pathname + u.search + u.hash, { replace: true, reset: false, invalidate: ['atrium:editions'], state: page.state });
	}
	// the page is built in its first edition: once the reader's own choice is known, that is fetched and named in the address
	$effect(() => {
		if (!ui.ready) return;
		main;
		untrack(async () => {
			const q = new URL(location.href).searchParams, [a, b] = choice(w.id, q);
			if ((a && a !== ed.id) || (b ?? '') !== (beside?.id ?? '')) if (!missing) await invalidate('atrium:editions');
			if (q.has('ed') || q.has('with')) keepChoice(w.id, a, b);
			else if (beside || ed.id !== texts[0].id) { const u = new URL(location.href); if (ed.id !== texts[0].id) u.searchParams.set('ed', ed.id); if (beside) u.searchParams.set('with', beside.id); replaceState(u.pathname + u.search + u.hash, page.state); }
		});
	});

	/* --- where the reader is ------------------------------------------------------- */
	let leaf: HTMLDivElement | undefined = $state(), chosen = $state(''), now = $state('');
	const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	const el = (id: string) => (id ? document.getElementById(id) : null);
	function reveal(id: string, smooth = false) {
		const x = el(id);
		if (!x || !leaf) return;
		const up = x.getBoundingClientRect().top - leaf.getBoundingClientRect().top;
		leaf.scrollTo({ top: leaf.scrollTop + up - (x.tagName[0] === 'H' ? 24 : leaf.clientHeight / 4), behavior: smooth && !still() ? 'smooth' : 'instant' });
	}
	const passages = () => [...(leaf?.querySelectorAll<HTMLElement>('[data-b]') ?? [])];
	function topmost() { const y = leaf?.getBoundingClientRect().top ?? 0; return passages().find((x) => x.getBoundingClientRect().bottom > y + 8)?.id ?? ''; }
	let ticking = false;
	function scrolled() {
		if (ticking) return;
		ticking = true;
		requestAnimationFrame(() => {
			ticking = false;
			if (!leaf) return;
			const y = leaf.getBoundingClientRect().top + 120;
			let last = '';
			for (const h of leaf.querySelectorAll<HTMLElement>('.lh[data-b]')) { if (h.getBoundingClientRect().top > y) break; last = h.id; }
			now = last;
		});
	}
	const keep = () => keepPlace({ work: w.id, page: main.id, name: placeName(w, main), at: leaf && leaf.scrollTop > 200 ? topmost() : undefined });
	const address = (hash: string) => replaceState(location.pathname + location.search + hash, page.state);
	function choose(id: string) {
		chosen = id;
		study.open = !!id;
		address(id ? `#${id}` : '');
	}
	/** Goes to the passage the address names, if this page has it. */
	function land() {
		const id = decodeURIComponent(location.hash.slice(1));
		if (!id || !main.blocks.some((b) => b.id === id)) return false;
		chosen = id;
		reveal(id);
		return true;
	}
	let landed = '';
	$effect(() => {
		main; side;
		untrack(async () => {
			await tick(); await document.fonts?.ready;
			const moved = landed !== location.pathname;
			landed = location.pathname;
			if (hold) { reveal(hold); hold = ''; }
			else if (moved) { chosen = ''; study.open = false; if (!land()) leaf?.scrollTo({ top: 0 }); }
			scrolled(); keep();
		});
	});
	// a link to another passage of the page already open
	$effect(() => { page.url; untrack(() => { if (location.pathname === landed && location.hash.slice(1) !== chosen) land(); }); });

	/* --- choosing, notes, previews --------------------------------------------------- */
	const mine = $derived.by(() => { const m = new Map<string, { hue?: string; bookmark?: boolean; note?: LibMark }>(); for (const x of libMarks(w.id, main.id)) { const o = m.get(x.at) ?? {}; if (x.kind === 'highlight') o.hue = x.hue; else if (x.kind === 'note') o.note = x; else o.bookmark = true; m.set(x.at, o); } return m; });
	const hl = (id?: string) => { const h = id && mine.get(id)?.hue; return h ? `hl hl-${h}` : ''; };
	const said = (id: string) => { const x = mine.get(id); return x ? `${x.bookmark ? ', bookmarked' : ''}${x.hue ? `, highlighted ${hueName(x.hue as any).toLowerCase()}` : ''}${x.note ? ', with your note' : ''}` : ''; };
	const noteOf = (a: HTMLElement) => { const second = !!a.closest('.beside'), p = second ? side! : main, e = second ? beside! : ed; return { label: `Note ${a.dataset.n}`, html: setText(p.notes?.[a.dataset.n!] ?? '', e.id) }; };
	function peekAt(a: HTMLElement, wait?: number) {
		if (a.dataset.n) return showPeek({ el: a, ...noteOf(a) }, wait);
		const r = ref(a.dataset.r ?? '');
		if (r) showPeek({ el: a, label: refName(r), slug: r.slug, c: r.c, v1: r.v1 ?? 1, v2: r.c2 || !r.v1 ? 999 : r.v2 }, wait);
	}
	const target = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('.nc,[data-r]');
	function onText(e: MouseEvent) {
		if (e.metaKey || e.ctrlKey || e.shiftKey) return;
		const x = (e.target as HTMLElement).closest<HTMLElement>('[data-p],.nc,[data-note]');
		if (!x) return;
		if (x.classList.contains('nc')) { e.preventDefault(); peekAt(x, 0); }
		else if (x.dataset.note) { choose(x.dataset.note); study.write++; }
		else { e.preventDefault(); choose(chosen === x.dataset.p ? '' : x.dataset.p!); }
	}

	/* --- keys ------------------------------------------------------------------------ */
	function keys(e: KeyboardEvent) {
		const t = e.target as HTMLElement, k = e.key;
		if (e.defaultPrevented || t.closest?.('input,textarea,select,[contenteditable],dialog') || e.altKey || e.metaKey || e.ctrlKey || !leaf) return;
		const idle = t === document.body;
		if (k === 'ArrowRight' && main.next) goto(at(w, main.next.page));
		else if (k === 'ArrowLeft' && main.prev) goto(at(w, main.prev.page));
		// the page itself does not scroll, its column does: give it the keys that move a page
		else if (idle && (k === 'PageDown' || k === 'PageUp' || k === ' ')) leaf.scrollBy({ top: (k === 'PageUp' || e.shiftKey ? -1 : 1) * (leaf.clientHeight - 60), behavior: still() ? 'instant' : 'smooth' });
		else if (idle && (k === 'ArrowDown' || k === 'ArrowUp')) leaf.scrollBy({ top: k === 'ArrowDown' ? 60 : -60 });
		else if (idle && (k === 'Home' || k === 'End')) leaf.scrollTo({ top: k === 'Home' ? 0 : leaf.scrollHeight });
		else if (k === 'j' || k === 'k') {
			const ids = passages().map((x) => x.id), i = chosen ? ids.indexOf(chosen) + (k === 'j' ? 1 : -1) : ids.indexOf(topmost());
			if (ids[i]) { choose(ids[i]); reveal(ids[i], true); }
		}
		else if (chosen && k === 'b') { const had = mine.get(chosen)?.bookmark; setLib({ work: w.id, page: main.id, at: chosen, name: [placeName(w, main), passageName(main, chosen)].filter(Boolean).join(', ') }, 'bookmark', had ? null : {}); say(had ? 'Bookmark removed' : 'Bookmarked'); }
		else if (chosen && k === 'n') { study.open = true; study.write++; }
		else if (k === 'Escape' && (ui.prefs || chosen || study.open)) { if (ui.prefs) ui.prefs = false; else { if (chosen) choose(''); study.open = false; } }
		else return;
		e.preventDefault(); hidePeek(0);
	}
</script>

<svelte:head>
	<title>{named} · Atrium</title>
	<meta name="description" content="{placeName(w, main)}{main.title ? `: ${main.title}` : ''}. {ed.title}, {ed.by}, {ed.year}." />
</svelte:head>
<Preview title={named} text={body.filter((b) => b.k !== 'h').map((b) => plain(b.t ?? '')).join(' ')} />
<svelte:window onkeydown={keys} />

{#snippet handle(b: Block, first: boolean)}
	{const x = $derived(first && b.id ? b.id : '')}
	{const cls = $derived(!b.n ? 'pm' : isNumber(b.n) ? 'vn' : 'lbl')}
	{#if x}<a class={[cls, { sel: chosen === x }]} href="#{x}" data-p={x} aria-label="{b.n || passageName(main, x) || 'Passage'}{said(x)}" aria-current={chosen === x ? 'true' : undefined}>{#if mine.get(x)?.bookmark}<span class="rb"></span>{/if}<span>{b.n || '¶'}</span></a>{' '}
	{:else if b.n}<span class={cls}>{b.n}</span>{' '}{/if}
{/snippet}
{#snippet block(b: Block, e: Edition, first: boolean)}
	<svelte:element this={first || b.k !== 'h' ? tag(b) : 'p'} id={first ? b.id : undefined} data-b={first ? b.id : undefined} class={['lb', b.k === 'h' ? `lh l${b.l ?? 2}` : `k-${b.k}`, { sel: !!b.id && chosen === b.id }, hl(b.id)]}>{@render handle(b, first)}{#if b.t}<span class="t">{@html setText(b.t, e.id)}</span>{/if}{#if first && b.id && mine.get(b.id)?.note}<button class="nm" data-note={b.id} aria-label="Your note" title="Your note"><Icon name="note" /></button>{/if}</svelte:element>
{/snippet}
{#snippet notes(p: typeof main, e: Edition)}
	{#if Object.keys(p.notes ?? {}).length}
		<section class="fns" aria-label="Notes, {edName(w, e.id)}">
			<h2 class="hd">Notes{side ? `, ${edName(w, e.id)}` : ''}</h2>
			<ol lang={e.lang}>{#each Object.entries(p.notes!) as [n, t]}<li id="{e.id}-n{n}"><a class="fnl" href="#{e.id}-c{n}" aria-label="Back to note {n} in the text" onclick={(x) => { x.preventDefault(); reveal(`${e.id}-c${n}`, true); el(`${e.id}-c${n}`)?.focus({ preventScroll: true }); }}>{n}</a> <span>{@html setText(t, e.id)}</span></li>{/each}</ol>
		</section>
	{/if}
{/snippet}

<div class={['reader', 'lib', { two: !!side }]}>
	<div class="bar">
		<button class="ib only-narrow" aria-label="Open the library" onclick={() => (ui.drawer = true)}><Icon name="menu" /></button>
		<button class="where" onclick={() => (ui.palette = true)} aria-label="{placeName(w, main)}. Go to another place" title="Go to a passage  ⌘K"><span>{[w.short || w.title, ...(w.n === 1 ? [] : main.up.map((u) => u.short))].filter(Boolean).join(' ')}</span>{#if w.n > 1}<b>{main.label.replace(/^\D*?(\d[\w.–-]*|[IVXLC]+)$/, '$1')}</b>{/if}<Icon name="down" size={12} /></button>
		{#if options.one.length > 1 || options.both.length}
			{#if options.both.length === 1}
				<div class="views" role="radiogroup" aria-label="Edition">
					{#each [...options.one, ...options.both] as o (o.join())}<button role="radio" aria-checked={value === `${o[0]} ${o[1]}` || (!!o[1] && !!beside)} class={[{ on: o[1] ? !!beside : !beside && ed.id === o[0] }]} onclick={() => pick(o[0], o[1])}>{label(o)}</button>{/each}
				</div>
			{/if}
			<select class={['views-narrow', { always: options.both.length > 1 }]} aria-label="Edition" {value} onchange={(e) => { const [a, b] = (e.target as HTMLSelectElement).value.split(' '); pick(a, b); }}>
				{#each options.one as o}<option value={o.join(' ')}>{label(o)}</option>{/each}
				{#if options.both.length > 1}<optgroup label="Side by side">{#each options.both as o}<option value={o.join(' ')}>{label(o)}</option>{/each}{#if beside && !options.both.some((o) => o.join(' ') === value)}<option {value}>{label([ed.id, beside.id])}</option>{/if}</optgroup>
				{:else}{#each options.both as o}<option value={beside ? value : o.join(' ')}>{label(o)}</option>{/each}{/if}
			</select>
		{/if}
		<span class="grow"></span>
		<button class="ib" data-prefs aria-label="Reading settings" aria-expanded={ui.prefs} title="Reading settings" onclick={() => (ui.prefs = !ui.prefs)}><Icon name="type" /></button>
		<button class="ib only-wide" aria-label={prefs.right ? 'Hide the panel' : 'Show the panel'} aria-pressed={prefs.right} title="On this page  ]" onclick={() => (prefs.right = !prefs.right)}><Icon name="right" /></button>
		<button class="ib only-mid" aria-label="On this page" aria-expanded={study.open} onclick={() => (study.open = !study.open)}><Icon name="right" /></button>
		<Prefs scripture={false} canPage={false} paged={false} />
	</div>

	<!-- The previews and the choice of a passage are the links' own: this only listens for them in one place. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="leaf" bind:this={leaf} onclick={onText} onscroll={scrolled} onscrollend={keep}
		onmouseover={(e) => { const a = target(e); if (a) peekAt(a); }} onmouseout={(e) => target(e) && hidePeek()} onfocusin={(e) => { const a = target(e); if (a?.matches(':focus-visible') && a.dataset.r) peekAt(a, 0); }} onfocusout={(e) => leavePeek(e.target)}>
		<div class="flow">
			<header class="chead">
				<p class="crumb">{#if w.n === 1}{[w.author, w.date].filter(Boolean).join(' · ')}{:else}<a href="/read/{w.id}">{w.title}</a>{here && main.title ? `, ${here}` : main.up.filter((u) => u.short).length ? `, ${main.up.filter((u) => u.short).map((u) => u.label).join(', ')}` : ''}{/if}</p>
				<h1 id={same?.id} lang={main.title && w.n > 1 ? ed.lang : undefined}>{title}</h1>
				<p class="edition">{ed.title}, {ed.by}, {ed.year}{#if beside}{' '}· {beside.title}, {beside.by}, {beside.year}{/if}</p>
				{#if missing}<p class="edition">This page is not in {edName(w, missing.id)} ({missing.title}).</p>{/if}
				{#if side && !aligned}<p class="edition">These two editions are divided differently, so they run beside each other without being matched passage by passage.</p>{/if}
			</header>
			{#if pairs && side && beside}
				<div class="text lt pairs">
					{#each pairs as r, i (i)}
						<div class="pair"><div lang={ed.lang}>{#each r.a as b, j (b.id ?? j)}{@render block(b, ed, true)}{/each}</div><div class="beside" lang={beside.lang}>{#each r.b as b, j (b.id ?? j)}{@render block(b, beside, false)}{/each}</div></div>
					{/each}
				</div>
				{@render notes(main, ed)}{@render notes(side, beside)}
				<Colophon {ed} src={main.src} /><Colophon ed={beside} src={side.src} />
			{:else}
				<div class="text lt" lang={ed.lang}>{#each body as b, j (b.id ?? j)}{@render block(b, ed, true)}{/each}</div>
				{@render notes(main, ed)}
				<Colophon {ed} src={main.src} />
			{/if}
			{#if main.prev || main.next}
				<nav class="turn" aria-label="Pages">
					{#if main.prev}<a href={at(w, main.prev.page)} rel="prev"><Icon name="prev" size={14} /><span>{main.prev.label}</span></a>{:else}<span></span>{/if}
					{#if main.next}<a href={at(w, main.next.page)} rel="next"><span>{main.next.label}</span><Icon name="next" size={14} /></a>{/if}
				</nav>
			{/if}
		</div>
	</div>
</div>

<aside class={['right', { open: study.open }]} aria-label="On this page">
	<Passage {w} {full} {ed} {beside} {main} {chosen} {now} {pick} close={() => choose('')} />
</aside>
