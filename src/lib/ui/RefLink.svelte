<script lang="ts">
	import { href, bySlug } from '#lib/bible.ts';
	import { showPeek, hidePeek } from '#lib/study.svelte.ts';
	let { slug, c, v1, v2 = v1, label, onfollow }: { slug: string; c: number; v1?: number; v2?: number; label: string; onfollow?: () => void } = $props();
	let el: HTMLAnchorElement;
	const show = (wait?: number) => showPeek({ el, label: label || `${bySlug.get(slug)?.name} ${c}:${v1}`, slug, c, v1: v1 ?? 1, v2: v1 ? v2 : 999 }, wait);
</script>

<a bind:this={el} class="ref" href={href(slug, c, v1, v2)} onmouseenter={() => show()} onmouseleave={() => hidePeek()} onfocus={() => show(0)} onblur={() => hidePeek()} onclick={() => { hidePeek(0); onfollow?.(); }}>{label}</a>
