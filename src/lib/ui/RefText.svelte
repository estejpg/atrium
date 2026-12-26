<script lang="ts">
	import RefLink from './RefLink.svelte';
	/** A line of a lexicon, with the passages it names as links, [[slug|chapter|verse|label]], and Strong's numbers too. */
	let { line }: { line: string } = $props();
	const RE = /\[\[([^|]+)\|(\d+)\|(\d+)\|([^\]]+)\]\]|\b([GH]\d{1,4})\b/g;
	const parts = $derived.by(() => {
		const out: (string | { s: string } | { slug: string; c: number; v: number; label: string })[] = [];
		let i = 0;
		for (const m of line.matchAll(RE)) { out.push(line.slice(i, m.index), m[5] ? { s: m[5].replace(/^(.)0+/, '$1') } : { slug: m[1], c: +m[2], v: +m[3], label: m[4] }); i = m.index! + m[0].length; }
		out.push(line.slice(i));
		return out;
	});
</script>

{#each parts as p}{#if typeof p === 'string'}{p}{:else if 's' in p}<a class="ref" href="/word?s={p.s}">{p.s}</a>{:else}<RefLink slug={p.slug} c={p.c} v1={p.v} label={p.label} />{/if}{/each}
