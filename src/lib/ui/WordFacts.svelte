<script lang="ts">
	import { evidence, type Row } from '#lib/data.ts';
	import { carried, checks, pieces, printed, EDITION } from '#lib/evidence.ts';
	import type { Picked } from '#lib/study.svelte.ts';
	/** The word as this verse has it: its parsing, its parts, its English, and what separate sources say of all three. */
	let { w, i }: { w: Picked; /** its place among the verse's original words */ i: number } = $props();
	const ev = $derived(evidence(w.at.slug, w.at.c));
	const hebrew = $derived(w.at && !/\p{Script=Greek}/u.test(w.g));
	const lang = $derived(hebrew ? 'hbo' : 'grc');
	const names = (ks: string[]) => ks.map((k) => EDITION[k] ?? k).join(', ');
</script>

<dl class="facts">
	{#if w.ml}<dt>Parsing</dt><dd>{w.ml.replace(/ \| /g, ' · ')}<span class="code">{w.m}</span> · <a href="/sources#bsb" class="ref">Berean tables</a></dd>{:else}<dt>Parsing</dt><dd>Unavailable in the table</dd>{/if}
	{#await ev}<dt>Checks</dt><dd class="quiet">…</dd>{:then e}
		{const row = $derived((e.words[w.at.v]?.[i] ?? []) as Row)}
		{const parts = $derived(pieces(row, e))}
		{const eds = $derived(printed(row, e))}
		{#if parts.length}<dt>Built from</dt><dd><ul class="pieces">{#each parts as p}<li><span {lang} dir="rtl">{p.text}</span><span>{p.is}</span></li>{/each}</ul></dd>{/if}
		{#if row[6]}<dt>Margin</dt><dd>Written <span {lang}>{row[6][0]}</span>, read <span {lang}>{row[6][1]}</span></dd>{/if}
		{#if w.st}<dt>English</dt><dd>{carried(w.st, row)}</dd>{/if}
		{#if eds}<dt>Editions</dt><dd>{#if !eds.lack.length}In all {eds.have.length} compared{:else}Not in {names(eds.lack)}<span class="sub-line quiet">In {names(eds.have)}</span>{/if}</dd>{/if}
		<dt>Checks</dt>
		<dd><ul class="checked">{#each checks(row, e, w.s) as c}<li class={[{ no: !c.ok }]}><span class="px-n" aria-hidden="true">{c.ok ? '=' : '≠'}</span>{c.text}</li>{/each}</ul></dd>
	{:catch}<dt>Checks</dt><dd class="quiet">They could not be loaded.</dd>{/await}
</dl>
