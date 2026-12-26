<script lang="ts">
	import RefText from './RefText.svelte';
	import type { Word } from '#lib/data.ts';
	/** The dictionaries' entries for a number, each under its own name. `open` shows them at once, on the entry's own page. */
	let { s, w, open = false }: { s: string; w: Word; open?: boolean } = $props();
</script>

{#if w.def.length}
	<details class="def" {open}>
		<summary>Definition <span class="quiet">{s[0] === 'H' ? 'Strong, 1890' : 'STEP Bible lexicon'}</span></summary>
		{#each open ? w.def : w.def.slice(0, 18) as line}<p><RefText {line} /></p>{/each}
	</details>
{/if}
{#if w.bdb}
	<details class="def bdb" {open}>
		<summary>Outline of senses <span class="quiet">Brown, Driver, Briggs, 1906</span></summary>
		{#each w.bdb as [, lines], i}
			{#if w.bdb.length > 1}<p class="quiet letter">Entry {i + 1} of {w.bdb.length}</p>{/if}
			{#each lines as [depth, label, text]}<p style="--d:{Math.max(0, depth - 1)}">{#if label}<b>{label}</b>{' '}{/if}<RefText line={text} /></p>{/each}
		{/each}
	</details>
{/if}
