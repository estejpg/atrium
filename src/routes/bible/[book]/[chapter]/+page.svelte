<script lang="ts">
	import { page } from '$app/state';
	import { goto, replaceState } from '$app/navigation';
	import { tick, untrack } from 'svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Study from '#lib/ui/Study.svelte';
	import RefLink from '#lib/ui/RefLink.svelte';
	import Preview from '#lib/ui/Preview.svelte';
	import Prefs from '#lib/ui/Prefs.svelte';
	import { prefs, keepPlace, type View } from '#lib/prefs.svelte.ts';
	import { study, pickWord, clear, showPeek, hidePeek, leavePeek, ui, say } from '#lib/study.svelte.ts';
	import { chapterMarks, toggleBookmark, hueName } from '#lib/marks.svelte.ts';
	import { evidence, type Evidence } from '#lib/data.ts';
	import { byNumber, type Entry } from '#lib/search.ts';
	import { describeDifferences } from '#lib/greek-interlinear.ts';
	import { neighbour, href, chapterName, cite, spaced, english, verseTokens, inOriginal, verseText, langName, htmlLang, type Token, type Block, type Run } from '#lib/bible.ts';

	let { data } = $props();
	const ch = $derived(data.ch), book = $derived(data.book);
	const prev = $derived(neighbour(book, ch.c, -1)), next = $derived(neighbour(book, ch.c, 1));
	const lang = $derived(ch.lang[0]);
	const rtl = $derived(lang !== 'grc');
	const origName = $derived(langName(lang));
	const views: [View, string, string][] = $derived(book.canon ? [['en', 'English', 'English']] : [['en', 'English', 'English'], ['or', origName, origName], ['pa', 'Parallel', 'English and ' + origName + ' side by side'], ['il', 'Interlinear', origName + ' order, English under each word'], ['ri', 'Reverse', 'English order, ' + origName + ' under each phrase']]);
	const view = $derived(book.canon ? 'en' : prefs.view);

	/* --- setting the text -------------------------------------------------- */
	type Piece = { sp: boolean; pre: string; e: string; post: string; t: Token; note?: number; cap?: string; q?: string };
	type Line = { k: string; t?: string; x?: Block['x']; runs?: { v: number; n?: 1; first?: boolean; ps: Piece[] }[] };
	const notes = $derived(ch.notes);
	const lines: Line[] = $derived.by(() => {
		let last = '', capped = false, begun = false;
		// The edition uses one style for the first line of a stanza and for set-off prose; length tells them apart.
		const long = (k?: Block) => (k?.r ?? []).reduce((n, r) => n + r.t.reduce((m, t) => m + t[0].length, 0), 0) > 120;
		return ch.blocks.map((k) => {
			if (!k.r) return { k: k.k, t: k.t, x: k.x };
			return { k: k.k === 'q0' && !long(k) ? 'q1 sz' : k.k, runs: k.r.map((r: Run) => ({ v: r.v, n: r.n, ps: r.t.map((t) => {
				const p = english(t);
				if (!p) return null;
				const piece: Piece = { sp: spaced(last, p), pre: t[1], e: t[0], post: t[2], t, note: t[10] };
				last = p;
				// A chapter that opens with a quotation mark keeps it, set before the initial in the same colour.
				if (!capped && !begun && k.k !== 'title' && r.n && r.v === 1 && /^[“‘"']*$/.test(t[1]) && /^[A-Z]/.test(t[0])) { capped = true; piece.cap = t[0][0]; piece.e = t[0].slice(1); piece.q = t[1]; piece.pre = ''; }
				if (k.k !== 'title') begun = true; // only the chapter's first word can take the initial
				return piece;
			}).filter((x) => x) as Piece[] })) };
		});
	});
	const capped = $derived(lines.some((l) => l.runs?.some((r) => r.ps.some((p) => p.cap))));
	/** For the original and the side-by-side views: whole verses, each in the paragraph where it begins. */
	const byVerse = $derived.by(() => {
		const tv = verseTokens(ch), out: { k: string; t?: string; x?: Block['x']; vs?: number[] }[] = [], seen = new Set<number>();
		for (const k of ch.blocks) {
			if (!k.r) { out.push({ k: k.k, t: k.t, x: k.x }); continue; }
			const vs = k.r.filter((r) => r.n && !seen.has(r.v)).map((r) => r.v);
			vs.forEach((v) => seen.add(v));
			if (!vs.length) continue;
			const prevBlock = out.at(-1);
			if (prevBlock?.k === 'p' && prevBlock.vs && k.k.startsWith('l')) prevBlock.vs.push(...vs);
			else out.push({ k: k.k.startsWith('q') && k.k !== 'q0' ? 'q' : k.k === 'title' ? k.k : 'p', vs });
		}
		return { blocks: out, tv };
	});
	/** The chapter's opening words, for its link preview: whole verses until there are enough. */
	const opening = $derived.by(() => { let s = ''; for (let v = 1; v <= ch.n && s.length < 200; v++) s += (s ? ' ' : '') + verseText(byVerse.tv.get(v) ?? []); return s; });
	const engOf = (v: number) => {
		let s = '';
		return (byVerse.tv.get(v) ?? []).map((t) => { const p = english(t); if (!p) return null; const r = { sp: spaced(s, p), t, p }; s = p; return r; }).filter((x) => x) as { sp: boolean; t: Token; p: string }[];
	};
	const strip = (g: string) => g.replace(/(?<=[׃\s])\s*[פס]$/, '');
	/** Hebrew words joined by a maqqef are written without a space. */
	const joined = (v: number, i: number) => inOriginal(byVerse.tv.get(v) ?? [])[i - 1][3].endsWith('־');
	const greekCap = $derived(lang === 'grc' ? (inOriginal(byVerse.tv.get(1) ?? [])[0]?.[3] ?? '').normalize('NFD')[0]?.toUpperCase() ?? '' : '');
	const initial = (c: string) => `/ornament/${/[A-Z]/.test(c) ? c : c.normalize('NFD')[0].toUpperCase().codePointAt(0)!.toString(16)}.svg`;

	/* --- word by word -------------------------------------------------------- */
	const byWord = $derived(view === 'il' || view === 'ri');
	/** What the interlinear shows beyond the chapter's own file, fetched only when it is asked for. */
	let ev: Evidence | undefined = $state.raw(), lex: Map<string, Entry> | undefined = $state.raw();
	$effect(() => {
		if (!byWord) return;
		const slug = book.slug, c = ch.c;
		evidence(slug, c).then((e) => { if (book.slug === slug && ch.c === c) ev = e; }, () => {});
	});
	$effect(() => { if (byWord && (prefs.lemma || prefs.meaning) && !lex) byNumber().then((m) => (lex = m), () => {}); });
	/** Where the English of a word that has none of its own is found: → further on, ← further back, as the eye goes. */
	function tie(v: number, t: Token): string {
		const bare = ['', '–', '·', '?'][t[8]];
		if (t[8] === 1 || !ev || ev.book !== book.slug || ev.chapter !== ch.c) return bare;
		const ts = byVerse.tv.get(v) ?? [], o = inOriginal(ts);
		const to = ev.words[v]?.[o.indexOf(t)]?.[5];
		if (!to) return bare;
		const there = to[1].map((n) => ts[n]).filter((x) => x && x !== t);
		if (!there.length) return `${bare} ${to[0]}`;
		const on = view === 'il' ? Math.min(...there.map((x) => x[7])) > t[7] : Math.min(...there.map((x) => ts.indexOf(x))) > ts.indexOf(t);
		return on !== (view === 'il' && rtl) ? `${to[0]} →` : `← ${to[0]}`;
	}

	/* --- the reader's own marks ------------------------------------------------- */
	const cm = $derived(chapterMarks(book.slug, ch.c));
	const hl = (v: number) => { const h = cm.get(v)?.hue; return h ? `hl hl-${h}` : ''; };
	const said = (v: number) => { const x = cm.get(v); return x ? `${x.bookmark ? ', bookmarked' : ''}${x.hue ? `, highlighted ${hueName(x.hue).toLowerCase()}` : ''}${x.notes.length ? ', with your note' : ''}` : ''; };
	/** The English page can split a verse across paragraphs: its note marker goes after the last piece. */
	const lastRun = $derived.by(() => { const m = new Map<number, string>(); lines.forEach((k, ki) => k.runs?.forEach((r, ri) => m.set(r.v, `${ki}.${ri}`))); return m; });
	// a marker or ribbon can move the text: keep the page that was being read
	let marksSeen = '';
	$effect(() => {
		const sig = [...cm].map(([v, x]) => `${v}${x.bookmark ? 'b' : ''}${x.ends.length}`).join();
		untrack(() => { if (marksSeen && sig !== marksSeen) measure(); marksSeen = sig; });
	});
	function openNote(id: string) {
		const m = [...cm.values()].flatMap((x) => x.ends).find((n) => n.id === id);
		if (!m) return;
		study.word = null; study.verses = [...m.vs]; anchor = m.vs[0]; study.open = true; study.write++;
		address(`#${m.vs[0]}${m.vs.length > 1 ? `-${m.vs.at(-1)}` : ''}`);
	}

	/* --- choosing ---------------------------------------------------------- */
	let anchor = 0;
	const address = (hash: string) => replaceState(location.pathname + location.search + hash, page.state);
	// the address names what is chosen, and stops naming it when it is let go
	let chosen = false;
	$effect(() => {
		const any = study.verses.length > 0;
		if (chosen && !any && location.hash) untrack(() => address(''));
		chosen = any;
	});
	function pickVerse(v: number, e?: MouseEvent | KeyboardEvent) {
		study.word = null;
		if (e?.shiftKey && study.verses.length) {
			const a = Math.min(anchor, v), z = Math.max(anchor, v);
			study.verses = Array.from({ length: z - a + 1 }, (_, i) => a + i);
		} else if (e && (e.metaKey || e.ctrlKey)) {
			study.verses = study.verses.includes(v) ? study.verses.filter((x) => x !== v) : [...study.verses, v].sort((a, z) => a - z);
			anchor = v;
		} else {
			study.verses = study.verses.length === 1 && study.verses[0] === v ? [] : [v];
			anchor = v;
		}
		study.open = study.verses.length > 0;
		const vs = study.verses;
		if (vs.length) address(`#${vs[0]}${vs.length > 1 && vs.at(-1) === vs[0] + vs.length - 1 ? `-${vs.at(-1)}` : ''}`);
	}
	function onText(e: MouseEvent) {
		const el = (e.target as HTMLElement).closest<HTMLElement>('[data-w],[data-v],[data-fn],[data-note]');
		if (!el) return;
		if (el.dataset.note) { openNote(el.dataset.note); return; }
		if (el.dataset.fn) { const n = +el.dataset.fn; showPeek({ el, label: `Note ${String.fromCharCode(96 + n)} · ${cite(book, ch.c, [notes[n - 1].v])}`, html: notes[n - 1].h }, 0); return; }
		if (el.dataset.w) { chooseWord(el.dataset.w); return; }
		e.preventDefault();
		pickVerse(+el.dataset.v!, e);
	}
	/** Studies the word a `data-w` names, or lets it go if it is the one being studied. */
	function chooseWord(w: string) {
		const [v, i] = w.split('.').map(Number);
		const t = (byVerse.tv.get(v) ?? [])[i];
		if (!t?.[3]) return;
		if (study.word && study.word.at.v === v && study.word.at.o === t[7] && study.word.at.c === ch.c) { study.word = null; return; }
		study.verses = [v];
		pickWord(t, book.slug, ch.c, v, ch.p);
	}
	const wi = (v: number, t: Token) => `${v}.${(byVerse.tv.get(v) ?? []).indexOf(t)}`;
	const isWord = (v: number, t: Token) => !!study.word && study.word.at.slug === book.slug && study.word.at.c === ch.c && study.word.at.v === v && study.word.at.o === t[7];
	const kin = (t: Token) => !!study.word?.s && t[6] === study.word.s;

	/* --- words from the keyboard ---------------------------------------------- */
	// The words of the one chosen verse become buttons that share a single tab stop: Tab or W goes into them,
	// the arrow keys go from word to word, Enter or Space studies one, and Escape goes back to the verse number.
	// Only that verse's words, so that a chapter does not become hundreds of buttons to a screen reader.
	// The interlinear views need none of this: there every word is a button already.
	const live = $derived(study.verses.length === 1 && !book.canon && !byWord ? study.verses[0] : 0);
	let rove = $state('');
	/** The words of a verse that this view sets in its main text, in the order they are set. */
	const shown = (v: number) => { const ts = byVerse.tv.get(v) ?? []; return view === 'or' ? inOriginal(ts) : ts.filter((t) => t[3] && english(t)); };
	/** The one word of the chosen verse that Tab lands on: the last one moved to, else the one being studied, else the first. */
	const stop = $derived.by(() => {
		if (!live) return '';
		const keys = shown(live).map((t) => wi(live, t)), w = study.word?.at;
		const cur = w && w.slug === book.slug && w.c === ch.c && w.v === live ? (byVerse.tv.get(live) ?? []).find((t) => t[7] === w.o) : undefined;
		return [rove, cur ? wi(live, cur) : ''].find((k) => k && keys.includes(k)) ?? keys[0] ?? '';
	});
	/** `side` is false for the original beside the English: reached by the arrows, not by Tab. */
	const keyed = (v: number, t: Token, side = true) => (v === live ? { role: 'button' as const, tabindex: side && wi(v, t) === stop ? 0 : -1, 'aria-pressed': isWord(v, t) } : {});
	function focusWords() {
		const v = study.verses.length === 1 ? study.verses[0] : 0;
		if (v) leaf?.querySelector<HTMLElement>(byWord ? `.st[data-w^="${v}."]` : '.w[role="button"][tabindex="0"]')?.focus();
	}
	/** Keys pressed on a word of the chosen verse. Returns false for a key the page should hear instead. */
	function wordKeys(e: KeyboardEvent, el: HTMLElement) {
		const k = e.key, all = [...(leaf?.querySelectorAll<HTMLElement>('.w[role="button"]') ?? [])], i = all.indexOf(el);
		let to: HTMLElement | undefined;
		if (k === 'Enter' || k === ' ') { e.preventDefault(); chooseWord(el.dataset.w!); return true; }
		if (k === 'ArrowRight' || k === 'ArrowLeft') to = all[i + ((k === 'ArrowRight') !== (getComputedStyle(el).direction === 'rtl') ? 1 : -1)];
		else if (k === 'Home') to = all[0];
		else if (k === 'End') to = all.at(-1);
		else if (k === 'Escape') {
			const n = document.getElementById(`v${live}`);
			if (!n?.matches('a,button')) return false; // with verse numbers hidden, Escape lets the verse go as usual
			e.preventDefault(); study.word = null; n.focus(); return true;
		} else return false;
		e.preventDefault(); // at the first or last word, the arrows stay in the verse and do not turn the page
		if (to) { rove = to.dataset.w!; to.focus(); }
		return true;
	}

	/* --- pages ------------------------------------------------------------- */
	let wideEnough = $state(true);
	const canPage = $derived(view === 'en' || view === 'or');
	const paged = $derived(canPage && (prefs.layout === 'pages' || (prefs.layout === 'auto' && wideEnough)));
	let leaf: HTMLDivElement | undefined = $state(), flow: HTMLDivElement | undefined = $state();
	/** A Hebrew page runs right to left, and so do its columns, its pages and its arrows. */
	const back = $derived(rtl && view === 'or');
	let at = $state(0), count = $state(1), cols = $state(2), W = 0;
	const GAP = 56;
	async function measure(keep = true) {
		if (!leaf || !flow) return;
		const anchorEl = keep && paged ? firstVisible() : null;
		W = leaf.clientWidth;
		cols = W > 720 ? 2 : 1;
		await tick();
		if (!paged) { count = 1; at = 0; return; }
		count = Math.max(1, Math.round((flow.scrollWidth + GAP) / (W + GAP)));
		if (anchorEl) turn(pageOf(anchorEl), true); else turn(Math.min(at, count - 1), true);
	}
	const pageOf = (el: Element) => { const r = el.getBoundingClientRect(), f = leaf!.getBoundingClientRect(); return Math.max(0, Math.floor(((back ? f.right - r.right : r.left - f.left) + Math.abs(leaf!.scrollLeft) + 2) / (W + GAP))); };
	function firstVisible() {
		const f = leaf!.getBoundingClientRect();
		for (const el of leaf!.querySelectorAll('[data-v],[data-vv]')) { const r = el.getBoundingClientRect(); if (!paged ? r.bottom > f.top : back ? r.right <= f.right + 2 : r.left >= f.left - 2) return el; }
		return null;
	}
	const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	function turn(n: number, instant = false) {
		at = Math.max(0, Math.min(n, count - 1));
		leaf?.scrollTo({ left: (back ? -1 : 1) * at * (W + GAP), behavior: instant || still() ? 'instant' : 'smooth' });
	}
	function step(d: 1 | -1, keyed = false) {
		if (paged && at + d >= 0 && at + d < count) return turn(at + d, keyed);
		const n = d === 1 ? next : prev;
		if (n) goto(href(n.b.slug, n.c), { state: { from: d } });
	}
	function reveal(el: Element | null, instant = false) {
		if (!el) return;
		if (paged) turn(pageOf(el), instant);
		else el.scrollIntoView({ block: 'center', behavior: instant || still() ? 'instant' : 'smooth' });
	}

	$effect(() => {
		if (!leaf) return;
		wideEnough = innerWidth >= 860;
		let t: ReturnType<typeof setTimeout>;
		const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => { wideEnough = innerWidth >= 860; measure(); }, 90); });
		ro.observe(leaf);
		const onReveal = (e: Event) => reveal(e.target as Element);
		leaf.addEventListener('reveal', onReveal);
		return () => { ro.disconnect(); leaf?.removeEventListener('reveal', onReveal); };
	});
	// a new chapter, a new view or new type: set it, then go where the address says
	$effect(() => {
		ch; view; prefs.size; prefs.lead; prefs.face; prefs.headings; prefs.numbers; prefs.notes; prefs.refs; prefs.translit; prefs.gloss; prefs.strongs; prefs.parsing; paged;
		untrack(async () => {
			await tick();
			if (!landed) await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
			flow?.getBoundingClientRect();
			await document.fonts?.ready;
			if (!leaf || !flow) return;
			at = 0; await measure(false);
			const from = (page.state as any)?.from;
			const held = hold; hold = 0;
			if (held) { reveal(document.getElementById(`v${held}`), true); return; }
			const moved = !!landed && landed !== location.pathname;
			landed = location.pathname;
			if (land()) return;
			if (moved) { study.verses = []; if (!study.word) study.open = false; } // a choice of verses belongs to its chapter
			if (from === -1 && paged) turn(count - 1, true);
			else if (!paged) leaf?.scrollTo({ top: 0 });
		});
	});
	/** Goes to the verses the address names, if it names any. */
	function land() {
		const m = location.hash.match(/^#(\d+)(?:-(\d+))?$/);
		if (!m || +m[1] < 1 || +m[1] > ch.n) return false;
		const a = +m[1], z = Math.max(a, Math.min(+(m[2] ?? a), ch.n));
		if (!study.seek) { study.verses = Array.from({ length: z - a + 1 }, (_, i) => a + i); anchor = a; }
		reveal(document.getElementById(`v${a}`), true);
		return true;
	}
	// a link to another verse of the chapter already open
	let landed = '';
	$effect(() => {
		page.url;
		untrack(() => { if (location.pathname === landed) land(); });
	});
	// a word followed from the concordance: choose it here
	$effect(() => {
		const s = study.seek;
		if (!s || s.slug !== book.slug || s.c !== ch.c) return;
		const t = (byVerse.tv.get(s.v) ?? []).find((x) => x[7] === s.o);
		untrack(() => { study.seek = null; if (t) { study.verses = [s.v]; pickWord(t, book.slug, ch.c, s.v, ch.p); } });
	});
	$effect(() => { keepPlace({ slug: book.slug, c: ch.c }); });
	$effect(() => {
		if (!ui.ready) return; // after the saved settings, so that a shared address wins
		const v = page.url.searchParams.get('view') as View;
		if (v && views.some((x) => x[0] === v)) untrack(() => (prefs.view = v));
	});
	let hold = 0;
	function setView(v: View) {
		if (book.canon || v === view) return;
		// stay with the verse being read
		const here = study.verses[0] ?? (leaf && Number((firstVisible() as HTMLElement | null)?.dataset.v));
		hold = here && here > 1 ? here : 0;
		prefs.view = v;
		const u = new URL(location.href); v === 'en' ? u.searchParams.delete('view') : u.searchParams.set('view', v);
		replaceState(u.pathname + u.search + u.hash, page.state);
	}
	let touchX = 0;

	/* --- keys -------------------------------------------------------------- */
	function keys(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (e.defaultPrevented || t.closest?.('input,textarea,select,[contenteditable],dialog') || e.altKey) return;
		if (e.metaKey || e.ctrlKey) return;
		if (t.matches?.('.w[role="button"]') && wordKeys(e, t)) return;
		const k = e.key;
		if (k === ' ' && t.closest?.('button,a,summary')) return; // Space presses what has the focus
		if (k === (back ? 'ArrowLeft' : 'ArrowRight') || k === 'PageDown' || (k === ' ' && paged && !e.shiftKey)) { e.preventDefault(); step(1, true); }
		else if (k === (back ? 'ArrowRight' : 'ArrowLeft') || k === 'PageUp' || (k === ' ' && paged && e.shiftKey)) { e.preventDefault(); step(-1, true); }
		else if (k === 'j' || k === 'k') {
			const cur = study.verses.at(k === 'j' ? -1 : 0) ?? 0, v = Math.max(1, Math.min(ch.n, cur + (k === 'j' ? 1 : -1)));
			pickVerse(v); reveal(document.getElementById(`v${v}`));
			if (t.matches?.('.w[role="button"]')) tick().then(focusWords); // keep the focus in the words, now the next verse's
		} else if (k === 'w' && study.verses.length === 1) { e.preventDefault(); focusWords(); }
		else if (k >= '1' && k <= '5' && !book.canon) setView(views[+k - 1][0]);
		else if ((k === 'b' || k === 'n') && study.verses.length) {
			const w = cite(book, ch.c, study.verses);
			if (k === 'b') say(toggleBookmark(book.slug, ch.c, study.verses) ? `${w} bookmarked` : `Bookmark on ${w} removed`);
			else { e.preventDefault(); study.word = null; study.open = true; study.write++; }
		}
		else if (k === 'Escape') { if (ui.prefs) ui.prefs = false; else clear(); }
		else return;
		hidePeek(0); // the reader has moved on: a note left open would stay behind
	}
</script>

<svelte:head>
	<title>{chapterName(book, ch.c)} · Atrium</title>
	{#if book.canon}<meta name="description" content="{chapterName(book, ch.c)} · World English Bible Classic, 2020" />{:else}<meta name="description" content="{chapterName(book, ch.c)} in the Berean Standard Bible, with the {origName} beside it, word by word." />{/if}
</svelte:head>
<Preview title="{chapterName(book, ch.c)} · {book.canon ? 'World English Bible Classic' : 'Berean Standard Bible'}" text={opening} />
<svelte:window onkeydown={keys} />

{#snippet number(v: number)}
	{#if prefs.numbers}<a class={['vn', { sel: study.verses.includes(v) }]} id="v{v}" data-v={v} href="#{v}" aria-label="Verse {v}{said(v)}" aria-current={study.verses.includes(v) ? 'true' : undefined}>{#if cm.get(v)?.bookmark}<span class="rb"></span>{/if}<span>{v}</span></a>{:else}<span id="v{v}" data-vv={v}></span>{/if}
{/snippet}
{#snippet ribbon()}
	{#if cm.get(1)?.bookmark}<span class="rb at-ini" aria-hidden="true"></span>{/if}
{/snippet}
{#snippet differs(v: number)}
	{#if v === 1 && prefs.notes && (data.comparison === "unavailable" || data.comparison === "incompatible")}<p class="nd">Nestle comparison {data.comparison}</p>{/if}{#if prefs.notes && data.nestle[v]}<p class="nd" dir="ltr">{#each describeDifferences('Nestle 1904', data.nestle[v]) as part, i (i)}{#if part.greek}<span lang="grc">{part.text}</span>{:else}{part.text}{/if}{/each}</p>{/if}
{/snippet}
{#snippet noted(v: number)}
	{#each cm.get(v)?.ends ?? [] as m (m.id)}<button class="nm" data-note={m.id} aria-label="Your note on {cite(book, ch.c, m.vs)}" title="Your note"><Icon name="note" /></button>{/each}
{/snippet}
{#snippet heading(k: { k: string; t?: string; x?: Block['x'] })}
	{#if k.k === 'h'}
		{#if prefs.headings}<h2 class="hd">{k.t}{#if prefs.refs && k.x?.length}<span class="px">{#each k.x as r, i}{i ? '; ' : ''}<RefLink slug={r[1]} c={r[2]} v1={r[3]} v2={r[4]} label={r[0]} />{/each}</span>{/if}</h2>{/if}
	{:else if prefs.headings}<p class="sub {k.k}">{k.t}</p>{/if}
{/snippet}
{#snippet head()}
	<header dir="ltr" class={['chead', { capped: capped && view === 'en' }]}>
		<h1><span class="bk">{book.slug === 'psalms' ? 'Psalm' : book.name}</span> <span class="cn">{ch.c}</span></h1>
		{#if book.canon}<p class="edition" dir="ltr">World English Bible Classic · 2020</p>{:else}<p class="edition" dir="ltr">{view === 'or' ? '' : 'Berean Standard Bible'}{view === 'en' ? '' : `${view === 'or' ? '' : ' · '}${origName}, ${lang === 'grc' ? 'Nestle base text' : 'Westminster Leningrad Codex'}`}</p>{/if}
	</header>
{/snippet}
{#snippet foot()}
	{#if notes.length && prefs.notes && (view === 'en' || view === 'pa' || view === 'ri')}
		<section class="fns" aria-label="Footnotes">
			<h2 class="hd">Notes</h2>
			<ol>{#each notes as n, i}<li><a class="fnl" href="#{n.v}" onclick={(e) => { e.preventDefault(); reveal(document.getElementById(`v${n.v}`)); }}>{String.fromCharCode(97 + i)}</a> <span class="quiet">{ch.c}:{n.v}</span> {@html n.h}</li>{/each}</ol>
		</section>
	{/if}
	{#if book.canon}<p class="colophon" dir="ltr">{cite(book, ch.c)} · World English Bible Classic, 2020 · <a href="/sources#web-deuterocanon">eBible.org</a>. English only. No word alignment.</p>{:else}<p class="colophon" dir="ltr">{cite(book, ch.c)}, from the <a href="/sources">Berean Standard Bible</a> (public domain){view !== 'en' ? `; ${origName} from its translation tables` : ''}{#if (view === 'il' || view === 'ri') && prefs.notes && Object.keys(data.nestle).length}; wording that differs in <a href="/sources#n1904">Nestle 1904</a> (CC0) is noted under each verse{/if}.</p>{/if}
	{#if !paged}
		<nav class="turn" dir="ltr" aria-label="Chapters">
			{#if prev}<a href={href(prev.b.slug, prev.c)} rel="prev"><Icon name="prev" size={14} /><span>{chapterName(prev.b, prev.c)}</span></a>{:else}<span></span>{/if}
			{#if next}<a href={href(next.b.slug, next.c)} rel="next"><span>{chapterName(next.b, next.c)}</span><Icon name="next" size={14} /></a>{/if}
		</nav>
	{/if}
{/snippet}

<div class={['reader', { paged, ornate: prefs.ornament }]} data-view={view} data-test={book.i < 39 ? 'ot' : 'nt'}>
	<div class="bar">
		<button class="ib only-narrow" aria-label="Open the library" onclick={() => (ui.drawer = true)}><Icon name="menu" /></button>
		<button class="where" onclick={() => (ui.palette = true)} aria-label="{chapterName(book, ch.c)}. Go to another passage" title="Go to a passage  ⌘K">{chapterName(book, ch.c)}<Icon name="down" size={12} /></button>
		<div class="views" role="radiogroup" aria-label="View">
			{#each views as [v, label, title], i}<button role="radio" aria-checked={view === v} class={[{ on: view === v }]} title="{title}  {i + 1}" onclick={() => setView(v)}>{label}</button>{/each}
		</div>
		<select class="views-narrow" aria-label="View" value={view} onchange={(e) => setView((e.target as HTMLSelectElement).value as View)}>{#each views as [v, label]}<option value={v}>{label}</option>{/each}</select>
		<span class="grow"></span>
		<button class="ib" data-prefs aria-label="Reading settings" aria-expanded={ui.prefs} title="Reading settings" onclick={() => (ui.prefs = !ui.prefs)}><Icon name="type" /></button>
		<button class="ib only-wide" aria-label={prefs.right ? 'Hide the study panel' : 'Show the study panel'} aria-pressed={prefs.right} title="Study panel  ]" onclick={() => (prefs.right = !prefs.right)}><Icon name="right" /></button>
		<button class="ib only-mid" aria-label="Study" aria-expanded={study.open} onclick={() => (study.open = !study.open)}><Icon name="right" /></button>
		<Prefs {canPage} {paged} />
	</div>

	<!-- The click here is for the pointer. By keyboard, a verse number is a link, and the words of the chosen verse are buttons that take the arrow keys (see wordKeys). -->
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div class="leaf" dir={back ? 'rtl' : undefined} bind:this={leaf} onclick={onText} onmouseover={(e) => { const el = (e.target as HTMLElement).closest<HTMLElement>('[data-fn]'); if (el) { const n = +el.dataset.fn!; showPeek({ el, label: `Note ${String.fromCharCode(96 + n)}`, html: notes[n - 1].h }); } }} onmouseout={(e) => (e.target as HTMLElement).closest('[data-fn]') && hidePeek()} onfocusout={(e) => leavePeek(e.target)}
		onfocusin={(e) => { if (paged && (e.target as HTMLElement).matches(':focus-visible')) turn(pageOf(e.target as Element), true); }}
		ontouchstart={(e) => (touchX = e.touches[0].clientX)} ontouchend={(e) => { const d = e.changedTouches[0].clientX - touchX; if (paged && Math.abs(d) > 60) step(d < 0 !== back ? 1 : -1); }}
		onscrollend={() => { if (leaf && paged && W) at = Math.round(Math.abs(leaf.scrollLeft) / (W + GAP)); }}>
		<div class="flow" dir={rtl && (view === 'or' || view === 'il') ? 'rtl' : undefined} bind:this={flow} style="--cols:{paged ? cols : 1};--gap:{GAP}px">
			{@render head()}
			{#if view === 'en'}
				<div class="text" lang="en">
					{#each lines as k, ki}
						{#if !k.runs}{@render heading(k)}
						{:else}
							<p class="b {k.k}">{#each k.runs as r, ri}{#if ri && r.ps[0]?.sp}{' '}{/if}{#if r.n && !(capped && r.v === 1 && r.ps[0]?.cap)}{@render number(r.v)}{/if}<span class={['vs', { sel: study.verses.includes(r.v) }, hl(r.v)]} data-vs={r.v}>{#each r.ps as p, pi}{(p.sp && pi ? ' ' : '') + p.pre}{#if p.cap}{#if p.q}<span class="ini-q">{p.q}</span>{/if}{@render ribbon()}<button class="ini" data-v="1" id="v1" aria-label="Verse 1{said(1)}" aria-current={study.verses.includes(1) ? 'true' : undefined} style="--m:url({initial(p.cap)})" tabindex="0"><span>{p.cap}</span></button>{/if}{#if p.t[3]}<span class={['w', { cur: isWord(r.v, p.t), kin: kin(p.t) }]} data-w={wi(r.v, p.t)} {...keyed(r.v, p.t)}>{p.e}</span>{:else}{p.e}{/if}{p.post}{#if p.note && prefs.notes}<button class="fn" data-fn={p.note} aria-label="Note {String.fromCharCode(96 + p.note)}">{String.fromCharCode(96 + p.note)}</button>{/if}{/each}</span>{#if lastRun.get(r.v) === `${ki}.${ri}`}{@render noted(r.v)}{/if}{/each}</p>
						{/if}
					{/each}
				</div>
			{:else if view === 'or'}
				<div class="text orig" lang={htmlLang(lang)} dir={rtl ? 'rtl' : 'ltr'}>
					{#each byVerse.blocks as k}
						{#if !k.vs}{#if k.k === 'h' && prefs.headings}<h2 class="hd" lang="en" dir="ltr">{k.t}</h2>{/if}
						{:else}
							<p class="b {k.k}">{#each k.vs as v}{#if v === 1 && lang === 'grc'}{@render ribbon()}<button class="ini" data-v="1" id="v1" aria-label="Verse 1{said(1)}" aria-current={study.verses.includes(1) ? 'true' : undefined} style="--m:url({initial(greekCap)})" tabindex="0"><span>{greekCap}</span></button>{:else}{@render number(v)}{/if}<span class={['vs', { sel: study.verses.includes(v) }, hl(v)]}>{#each inOriginal(byVerse.tv.get(v) ?? []) as t, i (i)}{i && !joined(v, i) ? ' ' : ''}<span class={['w', { cur: isWord(v, t), kin: kin(t) }]} data-w={wi(v, t)} {...keyed(v, t)}>{v === 1 && !i && lang === 'grc' ? strip(t[3]).normalize('NFD').replace(/^.\p{M}*/u, '').normalize('NFC') : strip(t[3])}</span>{/each}</span>{@render noted(v)}{' '}{/each}</p>
						{/if}
					{/each}
				</div>
			{:else if view === 'pa'}
				<div class="par-grid">
					{#each byVerse.blocks as k}
						{#if !k.vs}{#if k.k === 'h' && prefs.headings}<h2 class="hd" dir="ltr">{k.t}</h2>{/if}
						{:else}
							{#each k.vs as v}
								<div class={['prow', { sel: study.verses.includes(v) }, hl(v)]}>
									<p lang="en">{@render number(v)}{#each engOf(v) as x}{x.sp ? ' ' : ''}{x.t[1]}{#if x.t[3]}<span class={['w', { cur: isWord(v, x.t), kin: kin(x.t) }]} data-w={wi(v, x.t)} {...keyed(v, x.t)}>{x.t[0]}</span>{:else}{x.t[0]}{/if}{x.t[2]}{#if x.t[10] && prefs.notes}<button class="fn" data-fn={x.t[10]} aria-label="Note {String.fromCharCode(96 + x.t[10])}">{String.fromCharCode(96 + x.t[10])}</button>{/if}{/each}{@render noted(v)}</p>
									<p class="orig" lang={htmlLang(lang)} dir={rtl ? 'rtl' : 'ltr'}>{#each inOriginal(byVerse.tv.get(v) ?? []) as t, i (i)}{i && !joined(v, i) ? ' ' : ''}<span class={['w', { cur: isWord(v, t), kin: kin(t) }]} data-w={wi(v, t)} {...keyed(v, t, false)}>{strip(t[3])}</span>{/each}</p>
								</div>
							{/each}
						{/if}
					{/each}
				</div>
			{:else}
				<div class={['il', { ri: view === 'ri' }]}>
					{#each byVerse.blocks as k}
						{#if !k.vs}{#if k.k === 'h' && prefs.headings}<h2 class="hd" dir="ltr">{k.t}</h2>{/if}
						{:else}
							{#each k.vs as v}
								{const ts = $derived(view === 'il' ? inOriginal(byVerse.tv.get(v) ?? []) : (byVerse.tv.get(v) ?? []).filter((t) => t[3]))}
								<div class={['ilv', { sel: study.verses.includes(v) }, hl(v)]} dir={view === 'il' && rtl ? 'rtl' : 'ltr'}>
									{@render number(v)}
									<div class="sts">
									{#each ts as t}
										<button class={['st', { cur: isWord(v, t), kin: kin(t), none: t[8] !== 0 }]} data-w={wi(v, t)}>
											{#if view === 'ri'}<span class={['se', { tie: t[8] !== 0 }]} dir="ltr">{t[8] === 0 ? t[1] + (t[9] || t[0]) + t[2] : tie(v, t)}</span>{/if}
											<span class="sg" lang={htmlLang(lang)} dir={rtl ? 'rtl' : 'ltr'}>{strip(t[3]).replace(/[׃׀]$/, '')}{#if view === 'ri' && prefs.order}<span class="so" dir="ltr">{inOriginal(byVerse.tv.get(v) ?? []).indexOf(t) + 1}</span>{/if}</span>
											{#if prefs.translit}<span class="sr" dir="ltr">{t[4]}</span>{/if}
											{#if view === 'il' && prefs.gloss}<span class={['se', { tie: t[8] !== 0 }]} dir="ltr">{t[8] === 0 ? t[9] || t[0] : tie(v, t)}</span>{/if}
											{#if prefs.lemma && t[6]}<span class="lem" lang={htmlLang(lang)} dir={rtl ? 'rtl' : 'ltr'}>{lex?.get(t[6])?.l ?? '…'}</span>{/if}
											{#if prefs.meaning && t[6]}<span class="mng" dir="ltr">{lex?.get(t[6])?.gloss ?? '…'}</span>{/if}
											{#if prefs.strongs && t[6]}<span class="sn" dir="ltr">{t[6]}</span>{/if}
											{#if prefs.parsing && t[5]}<span class="sn" dir="ltr" title={ch.p[t[5]]}>{t[5]}</span>{/if}
										</button>
									{/each}
									{@render noted(v)}
									</div>
									{@render differs(v)}
								</div>
							{/each}
						{/if}
					{/each}
					<dl class="quiet il-key" dir="ltr">
						<div><dt>→ ←</dt><dd>carried by the English named, further on or back</dd></div>
						<div><dt>·</dt><dd>carried by a neighbour; which is not recorded</dd></div>
						<div><dt>–</dt><dd>not translated</dd></div>
						<div><dt>?</dt><dd>the source does not say</dd></div>
						<div><dt>[ ]</dt><dd>supplied in English</dd></div>
						{#if view === 'ri' && prefs.order}<div><dt><span class="so">3</span></dt><dd>place in the {origName}</dd></div>{/if}
					</dl>
				</div>
			{/if}
			{@render foot()}
		</div>
	</div>

	{#if paged}
		<nav class="pager" aria-label="Pages" dir={back ? 'rtl' : undefined}>
			<button class="ib" onclick={() => step(-1)} aria-label={at > 0 ? 'Previous page' : prev ? `Previous chapter, ${chapterName(prev.b, prev.c)}` : 'Start of the Bible'} disabled={at === 0 && !prev}><Icon name="prev" /></button>
			<p aria-live="polite">{#if count > 1 && count <= 12}{#each Array.from({ length: count }) as _, i}<button class={['dot', { on: i === at }]} aria-label="Page {i + 1} of {count}" aria-current={i === at ? 'page' : undefined} onclick={() => turn(i)}></button>{/each}{/if}<span class="pg" dir="ltr">{at + 1} / {count}</span></p>
			<button class="ib" onclick={() => step(1)} aria-label={at < count - 1 ? 'Next page' : next ? `Next chapter, ${chapterName(next.b, next.c)}` : 'End of the Bible'} disabled={at === count - 1 && !next}><Icon name="next" /></button>
		</nav>
	{/if}
</div>

<aside class={['right', { open: study.open }]} aria-label="Study">
	<Study {ch} {book} />
</aside>
