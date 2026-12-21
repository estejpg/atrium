<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import { marks, remove, restore, removeAll, exportJSON, importJSON, hueName, type Mark, type Kind } from '#lib/marks.svelte.ts';
	import { bySlug, cite, href, type Book } from '#lib/bible.ts';
	import { bookText, passage } from '#lib/data.ts';
	import { fold } from '#lib/search.ts';

	let kind: '' | Kind = $state(''), order: 'bible' | 'recent' = $state('bible'), text = $state('');
	let undo: { label: string; marks: Mark[] } | null = $state(null);
	let message = $state(''), sure = $state(false), file: HTMLInputElement | undefined = $state();
	$effect(() => { const q = new URL(location.href).searchParams.get('q'); if (q) text = q; });

	/** Marks on the same verses are one entry: a bookmark, a colour and a note on John 1:14 read as one. */
	type Entry = { key: string; b: Book; c: number; vs: number[]; marks: Mark[]; edited: number };
	const all = $derived.by(() => {
		const by = new Map<string, Entry>();
		for (const m of marks.list) {
			const k = `${m.slug} ${m.c} ${m.vs.join(',')}`;
			const e = by.get(k) ?? { key: k, b: bySlug.get(m.slug)!, c: m.c, vs: m.vs, marks: [], edited: 0 };
			e.marks.push(m);
			e.edited = Math.max(e.edited, m.edited);
			by.set(k, e);
		}
		return [...by.values()];
	});
	const count = (k: Kind) => marks.list.filter((m) => m.kind === k).length;
	const entries = $derived.by(() => {
		const want = fold(text);
		const list = all.filter((e) => (!kind || e.marks.some((m) => m.kind === kind)) && (!want || fold(cite(e.b, e.c, e.vs) + ' ' + e.marks.map((m) => m.note ?? '').join(' ')).includes(want)));
		return order === 'recent' ? list.sort((a, z) => z.edited - a.edited) : list.sort((a, z) => a.b.i - z.b.i || a.c - z.c || a.vs[0] - z.vs[0]);
	});
	const groups = $derived.by(() => {
		if (order === 'recent') return [{ name: '', list: entries }];
		const out: { name: string; list: Entry[] }[] = [];
		for (const e of entries) { if (out.at(-1)?.name !== e.b.name) out.push({ name: e.b.name, list: [] }); out.at(-1)!.list.push(e); }
		return out;
	});
	const when = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

	function drop(e: Entry) {
		undo = { label: cite(e.b, e.c, e.vs), marks: remove(e.marks.map((m) => m.id)) };
	}
	function dropAll() { undo = { label: `all ${marks.list.length}`, marks: removeAll() }; sure = false; }
	function back() { if (undo) restore(undo.marks); undo = null; }

	/* --- files -------------------------------------------------------------------- */
	const stamp = () => new Date().toISOString().slice(0, 10);
	function save(name: string, type: string, body: string) {
		const a = document.createElement('a');
		a.href = URL.createObjectURL(new Blob([body], { type }));
		a.download = name;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 2000);
	}
	function exportFile() { save(`atrium-notes-${stamp()}.json`, 'application/json', exportJSON()); message = `Exported ${marks.list.length} ${marks.list.length === 1 ? 'mark' : 'marks'} to a file. Keep it to bring them back here or on another device.`; }
	async function exportText() {
		const sorted = [...all].sort((a, z) => a.b.i - z.b.i || a.c - z.c || a.vs[0] - z.vs[0]);
		let out = `# Notes from Atrium\n\nExported ${when(Date.now())}. Bible text: Berean Standard Bible, public domain.\n`;
		let last = '';
		for (const e of sorted) {
			if (e.b.name !== last) { out += `\n## ${e.b.name}\n`; last = e.b.name; }
			const vs = await passage(e.b.slug, e.c, e.vs[0], e.vs.at(-1));
			const kept = e.marks.filter((m) => m.kind !== 'note').map((m) => (m.kind === 'bookmark' ? 'Bookmarked' : `Highlighted ${hueName(m.hue).toLowerCase()}`));
			out += `\n### ${cite(e.b, e.c, e.vs)}\n\n> ${vs.filter((x) => e.vs.includes(x.v)).map((x) => x.t).join(' ')}\n`;
			if (kept.length) out += `\n${kept.join(' · ')}\n`;
			for (const m of e.marks) if (m.note) out += `\n${m.note}\n`;
		}
		save(`atrium-notes-${stamp()}.md`, 'text/markdown', out);
		message = 'Exported your notes as text, with each passage quoted.';
	}
	async function bring(e: Event) {
		const f = (e.target as HTMLInputElement).files?.[0];
		if (!f) return;
		try {
			const r = importJSON(await f.text());
			const bits = [`${r.added} new`, r.updated ? `${r.updated} updated` : '', r.same ? `${r.same} already here` : ''].filter(Boolean).join(', ');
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
		<button class="btn" onclick={exportFile} disabled={!marks.list.length}><Icon name="download" size={14} />Export</button>
		<button class="btn" onclick={exportText} disabled={!marks.list.some((m) => m.note)}><Icon name="note" size={14} />Export notes as text</button>
		<button class="btn" onclick={() => file?.click()}><Icon name="upload" size={14} />Bring back from a file</button>
		<input type="file" accept=".json,application/json" bind:this={file} onchange={bring} class="vh" tabindex="-1" aria-hidden="true" />
	</div>
	<div class="status" role="status">
		{#if undo}<p>Removed {undo.label}. <button class="plain" onclick={back}>Undo</button></p>{/if}
		{#if message}<p>{message}</p>{/if}
		{#if !marks.saved}<p>These could not be saved on this device: its storage may be full or switched off. Export them to keep them.</p>{/if}
	</div>

	{#if marks.list.length}
		<div class="filters">
			<div class="chips" role="radiogroup" aria-label="Show">
				<button role="radio" aria-checked={kind === ''} class={[{ on: kind === '' }]} onclick={() => (kind = '')}>All <span>{all.length}</span></button>
				{#each [['bookmark', 'Bookmarks'], ['highlight', 'Highlights'], ['note', 'Notes']] as [k, name]}
					<button role="radio" aria-checked={kind === k} class={[{ on: kind === k }]} onclick={() => (kind = k as Kind)}>{name} <span>{count(k as Kind)}</span></button>
				{/each}
			</div>
			<div class="chips" role="radiogroup" aria-label="Order">
				<button role="radio" aria-checked={order === 'bible'} class={[{ on: order === 'bible' }]} onclick={() => (order = 'bible')}>Bible order</button>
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
								<a class="ref" href={href(e.b.slug, e.c, e.vs[0], e.vs.at(-1))}>{cite(e.b, e.c, e.vs)}</a>
								{#if bm}<span class="badge"><Icon name="bookmark" size={13} />Bookmark</span>{/if}
								{#if hl}<span class="badge"><i class="sw hl-{hl.hue}"></i>{hueName(hl.hue)}</span>{/if}
								<span class="grow"></span>
								<button class="ib" aria-label="Remove {e.marks.map((m) => m.kind).join(', ')} on {cite(e.b, e.c, e.vs)}" title="Remove" onclick={() => drop(e)}><Icon name="x" size={14} /></button>
							</div>
							{#await bookText(e.b.slug) then t}<p class={['vt', hl && `hl hl-${hl.hue}`]}>{e.vs.map((v) => t[e.c]?.[v] ?? '').join(' ')}</p>{/await}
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
				<p>Remove all {marks.list.length}? You can undo it until you leave this page; after that, only an exported file can bring them back.</p>
				<button class="btn" onclick={dropAll}>Remove all</button> <button class="btn" onclick={() => (sure = false)}>Keep them</button>
			{:else}<button class="plain" onclick={() => (sure = true)}>Remove all…</button>{/if}
		</div>
	{:else if marks.ready}
		<p class="empty">Nothing yet. While reading, choose a verse number, then <b>Bookmark</b>, a colour, or <b>Note</b>. You can also press <kbd>B</kbd> or <kbd>N</kbd> with a verse chosen.</p>
	{/if}
</div>
