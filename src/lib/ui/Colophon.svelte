<script lang="ts">
	import { type Edition, type Check, type Page, host, visit } from '#lib/works.ts';
	let { ed, src }: { ed: Edition; src?: Page['src'] } = $props();
	const n = (x?: number) => x?.toLocaleString('en') ?? '';
	const WHAT: Record<string, (c: Check) => string> = {
		structure: (c) => `Nothing missing: ${c.of ? `${n(c.match)} of ${n(c.of)} ${c.unit ?? 'divisions'}, ` : ''}counted against`,
		compared: (c) => `Compared word by word${c.of ? ` (${n(c.match)} of ${n(c.of)} ${c.unit ?? 'words'} the same, ${c.percent}%)` : ''} with`,
		'scan-sample': (c) => `Read against the printed page${c.of ? `, ${n(c.match)} of ${n(c.of)} ${c.unit === 'words' || !c.unit ? 'passages' : c.unit} alike` : ''}:`,
		'scan-full': (c) => `Every page read against the printed page${c.of ? ` (${n(c.match)} of ${n(c.of)} ${c.unit ?? 'pages'})` : ''}:`
	};
</script>

<section class="colophon" lang="en" aria-label="About this edition">
	<p><b>{ed.title}</b>, {ed.by}{ed.publisher ? `, ${ed.publisher}` : ''}, {ed.year}. {ed.licence}. Digital copy: {ed.digital} (<a href={visit(ed.proof)} rel="external">{ed.terms ? 'its terms' : host(ed.proof)}</a>).
		{#if src?.url}<a href={visit(src.url)} rel="external">Printed page{src.p ? ` ${src.p}` : ''}</a>.{:else if ed.scan}<a href={visit(ed.scan)} rel="external">The printed book</a>{src?.p ? `, p. ${src.p}` : ''}.{/if}</p>
	{#if ed.gaps?.length}<p><b>Known gaps.</b> {ed.gaps.join(' ')}</p>{/if}
	<details>
		<summary>How this text was checked</summary>
		<ul>{#each ed.checks as c}<li>{(WHAT[c.kind] ?? (() => c.kind))(c)} {#if c.url}<a href={visit(c.url)} rel="external">{c.against}</a>{:else}{c.against}{/if}.{#if c.note}{' '}{c.note}{/if} <span class="when">{c.date}</span></li>{/each}</ul>
		{#if ed.terms}<p>The digital copy’s terms: {ed.terms}</p>{/if}
		{#if ed.notes}<p>{ed.notes}</p>{/if}
		<p><a href="/sources#{ed.sources[0]}">Source files and their checksums</a></p>
	</details>
</section>
