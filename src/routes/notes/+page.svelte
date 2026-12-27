<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import { SUPPORT, SYNC } from '#lib/flags.ts';
	import { marks, remove, restore, removeAll, exportJSON, importJSON, hueName, type Mark, type LibMark, type Kind } from '#lib/marks.svelte.ts';
	import { bySlug, byOrder, cite, href } from '#lib/bible.ts';
	import { at, byId, pageOf, plain } from '#lib/works.ts';
	import { bookText } from '#lib/data.ts';
	import { fold } from '#lib/search.ts';

	let kind: '' | Kind = $state(''), order: 'shelf' | 'recent' = $state('shelf'), text = $state('');
	let undo: { label: string; gone: ReturnType<typeof remove> } | null = $state(null);
	let message = $state(''), sure = $state(false), file: HTMLInputElement | undefined = $state();

	/** Marks on the same passage are one entry: a bookmark, a colour and a note on John 1:14 read as one. `rank` puts Scripture
	    first, in the order of the Bible, then the library in the order of its shelves. */
	type Entry = { key: string; group: string; name: string; link: string; rank: number[]; marks: (Mark | LibMark)[]; edited: number; quote: () => Promise<string>; from?: string };
	const all = $derived.by(() => {
		const by = new Map<string, Entry>();
		const put = (key: string, m: Mark | LibMark, make: () => Omit<Entry, 'key' | 'marks' | 'edited'>) => {
			const e = by.get(key) ?? { key, ...make(), marks: [], edited: 0 };
			e.marks.push(m);
			e.edited = Math.max(e.edited, m.edited);
			by.set(key, e);
		};
		for (const m of [...marks.list].sort((a, z) => byOrder(bySlug.get(a.slug)!, bySlug.get(z.slug)!))) {
			const b = bySlug.get(m.slug)!;
			put(`${m.slug} ${m.c} ${m.vs.join(',')}`, m, () => ({ group: b.name, name: cite(b, m.c, m.vs), link: href(b.slug, m.c, m.vs[0], m.vs.at(-1)), rank: [0, 0, m.c, m.vs[0]],
				quote: () => bookText(b.slug).then((t) => m.vs.map((v) => t[m.c]?.[v] ?? '').join(' ')) }));
		}
		for (const m of marks.lib) {
			const w = byId.get(m.work), ed = w?.eds.find((e) => !e[3]);
			put(`${m.work}/${m.page}#${m.at}`, m, () => ({ group: w?.title ?? m.name.split(',')[0], name: m.name, link: w ? at(w, m.page, m.at) : '', rank: [1, w?.i ?? 9999, 0, 0], from: ed?.[2],
				quote: () => (w && ed ? pageOf(w.id, ed[0], m.page).then((p) => plain(p.blocks.find((x) => x.id === m.at)?.t ?? '')) : Promise.resolve('')) }));
		}
		return [...by.values()];
	});
	const total = $derived(marks.list.length + marks.lib.length);
	const count = (k: Kind) => [...marks.list, ...marks.lib].filter((m) => m.kind === k).length;
	const byPlace = (a: Entry, z: Entry) => a.rank[0] - z.rank[0] || a.rank[1] - z.rank[1] || (a.group === z.group ? a.rank[2] - z.rank[2] || a.rank[3] - z.rank[3] || a.name.localeCompare(z.name, 'en', { numeric: true }) : 0);
	const entries = $derived.by(() => {
		const want = fold(text);
		const list = all.filter((e) => (!kind || e.marks.some((m) => m.kind === kind)) && (!want || fold(e.name + ' ' + e.marks.map((m) => m.note ?? '').join(' ')).includes(want)));
		return order === 'recent' ? list.sort((a, z) => z.edited - a.edited) : list.sort(byPlace);
	});
	const groups = $derived.by(() => {
		if (order === 'recent') return [{ name: '', list: entries }];
		const out: { name: string; list: Entry[] }[] = [];
		for (const e of entries) { if (out.at(-1)?.name !== e.group) out.push({ name: e.group, list: [] }); out.at(-1)!.list.push(e); }
		return out;
	});
	const when = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

	function drop(e: Entry) {
		undo = { label: e.name, gone: remove(e.marks.map((m) => m.id)) };
	}
	function dropAll() { undo = { label: `all ${total}`, gone: removeAll() }; sure = false; }
	function back() { if (undo) restore(undo.gone); undo = null; }

	/* --- files -------------------------------------------------------------------- */
	const stamp = () => new Date().toISOString().slice(0, 10);
	function save(name: string, type: string, body: string) {
		const a = document.createElement('a');
		a.href = URL.createObjectURL(new Blob([body], { type }));
		a.download = name;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 2000);
	}
	function exportFile() { save(`atrium-notes-${stamp()}.json`, 'application/json', exportJSON()); message = `Exported ${total} ${total === 1 ? 'mark' : 'marks'} to a file. Keep it to bring them back here or on another device.`; }
	async function exportText() {
		let out = `# Notes from Atrium\n\nExported ${when(Date.now())}. Passage quotations are limited to the 66-book Berean Standard Bible. Other works are cited by reference.\n`;
		let last = '';
		for (const e of [...all].sort(byPlace)) {
			if (e.group !== last) { out += `\n## ${e.group}\n`; last = e.group; }
			const kept = e.marks.filter((m) => m.kind !== 'note').map((m) => (m.kind === 'bookmark' ? 'Bookmarked' : `Highlighted ${hueName(m.hue).toLowerCase()}`));
			const first = e.marks[0];
			const b = 'slug' in first && bySlug.get(first.slug);
			const quote = b && !b.canon ? await e.quote().catch(() => '') : '';
			const edition = b ? (b.canon ? 'WEB Classic · 2020' : 'Berean Standard Bible') : e.from;
			out += `\n### ${e.name}\n${quote ? '> '+quote+'\n' : ''}${edition ? edition+'\n' : ''}`;
			if (kept.length) out += `\n${kept.join(' · ')}\n`;
			for (const m of e.marks) if (m.note) out += `\n${m.note}\n`;
		}
		save(`atrium-notes-${stamp()}.md`, 'text/markdown', out);
		message = 'Exported notes and references. Only BSB passages are quoted.';
	}
	async function bring(e: Event) {
		const f = (e.target as HTMLInputElement).files?.[0];
		if (!f) return;
		try {
			const r = importJSON(await f.text());
			const bits = [`${r.added} new`, r.updated ? `${r.updated} updated` : '', r.removed ? `${r.removed} removed, as they were removed on the device that exported them` : '', r.same ? `${r.same} already here` : ''].filter(Boolean).join(', ');
			message = `Brought back from ${f.name}: ${bits}.${r.skipped ? ` ${r.skipped} ${r.skipped === 1 ? 'entry was' : 'entries were'} damaged or unknown, and skipped.` : ''}`;
		} catch (err) { message = (err as Error).message; }
		(e.target as HTMLInputElement).value = '';
	}
</script>

<svelte:head><title>Your notes · Atrium</title></svelte:head>

<div class="page prose notes">
	<h1>Your notes</h1>
	<p class="lede">Bookmarks, highlights and notes you make while reading. They are kept in this browser, on this device only. Export them to keep a copy or to move them.</p>

	<div class="files">
		<button class="btn" onclick={exportFile} disabled={!total}><Icon name="download" size={14} />Export</button>
		<button class="btn" onclick={exportText} disabled={!count('note')}><Icon name="note" size={14} />Export notes as text</button>
		<button class="btn" onclick={() => file?.click()}><Icon name="upload" size={14} />Bring back from a file</button>
		<input type="file" accept=".json,application/json" bind:this={file} onchange={bring} class="vh" tabindex="-1" aria-hidden="true" />
	</div>
	<div class="status" role="status">
		{#if undo}<p>Removed {undo.label}. <button class="plain" onclick={back}>Undo</button></p>{/if}
		{#if message}<p>{message}</p>{/if}
		{#if !marks.saved}<p>These could not be saved on this device: its storage may be full or switched off. Export them to keep them.</p>{/if}
	</div>

	{#if SYNC}{#await import('#lib/ui/SyncPanel.svelte') then Panel}<Panel.default />{/await}{/if}
	{#if SUPPORT}{#await import('#lib/ui/SupportPanel.svelte') then Panel}<Panel.default />{/await}{/if}

	{#if total}
		<div class="filters">
			<div class="chips" role="radiogroup" aria-label="Show">
				<button role="radio" aria-checked={kind === ''} class={[{ on: kind === '' }]} onclick={() => (kind = '')}>All <span>{all.length}</span></button>
				{#each [['bookmark', 'Bookmarks'], ['highlight', 'Highlights'], ['note', 'Notes']] as [k, name]}
					<button role="radio" aria-checked={kind === k} class={[{ on: kind === k }]} onclick={() => (kind = k as Kind)}>{name} <span>{count(k as Kind)}</span></button>
				{/each}
			</div>
			<div class="chips" role="radiogroup" aria-label="Order">
				<button role="radio" aria-checked={order === 'shelf'} class={[{ on: order === 'shelf' }]} onclick={() => (order = 'shelf')}>{marks.lib.length ? 'Library order' : 'Bible order'}</button>
				<button role="radio" aria-checked={order === 'recent'} class={[{ on: order === 'recent' }]} onclick={() => (order = 'recent')}>Most recent</button>
			</div>
		</div>
		<label class="qbox small"><Icon name="search" /><span class="vh">Find in your notes</span><input type="search" bind:value={text} placeholder="Find in your notes" autocomplete="off" /></label>

		{#each groups as g (g.name)}
			<section class="entries">
				{#if g.name}<h2>{g.name}</h2>{/if}
				<ol>
					{#each g.list as e (e.key)}
						{const bm = $derived(e.marks.find((m) => m.kind === 'bookmark'))}
						{const hl = $derived(e.marks.find((m) => m.kind === 'highlight'))}
						<li class="entry">
							<div class="eh">
								{#if e.link}<a class="ref" href={e.link}>{e.name}</a>{:else}<span>{e.name} <span class="quiet">no longer in the library</span></span>{/if}
								{#if bm}<span class="badge"><Icon name="bookmark" size={13} />Bookmark</span>{/if}
								{#if hl}<span class="badge"><i class="sw hl-{hl.hue}"></i>{hueName(hl.hue)}</span>{/if}
								<span class="grow"></span>
								<button class="ib" aria-label="Remove {e.marks.map((m) => m.kind).join(', ')} on {e.name}" title="Remove" onclick={() => drop(e)}><Icon name="x" size={14} /></button>
							</div>
							{#await e.quote() then t}{#if t}<p class={['vt', hl && `hl hl-${hl.hue}`]}>{t}</p>{/if}{:catch}<p class="quiet">The passage could not be loaded.</p>{/await}
							{#each e.marks.filter((m) => m.note) as m (m.id)}<p class="nt">{m.note}</p>{/each}
							<p class="quiet when">{e.marks.length === 1 && e.edited === e.marks[0].made ? 'Made' : 'Edited'} {when(e.edited)}</p>
						</li>
					{/each}
				</ol>
			</section>
		{:else}
			<p class="quiet empty">Nothing matches. <button class="plain" onclick={() => { text = ''; kind = ''; }}>Show them all</button></p>
		{/each}

		<div class="danger">
			{#if sure}
				<p>Remove all {total}? You can undo it until you leave this page; after that, only an exported file can bring them back.</p>
				<button class="btn" onclick={dropAll}>Remove all</button> <button class="btn" onclick={() => (sure = false)}>Keep them</button>
			{:else}<button class="plain" onclick={() => (sure = true)}>Remove all…</button>{/if}
		</div>
	{:else if marks.ready}
		<p class="empty">Nothing yet. While reading, choose a verse number or the mark beside a passage, then <b>Bookmark</b>, a colour, or <b>Note</b>. You can also press <kbd>B</kbd> or <kbd>N</kbd> with one chosen.</p>
	{/if}
</div>
