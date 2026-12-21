<script lang="ts">
	import { peek, keepPeek, hidePeek } from '#lib/study.svelte.ts';
	import { passage } from '#lib/data.ts';
	import { href } from '#lib/bible.ts';
	import { page } from '$app/state';

	const now = $derived(peek.now);
	const W = 320;
	let box: HTMLDivElement | undefined = $state();
	let pos = $state({ x: 0, y: 0, up: false, ox: 0 });

	$effect(() => {
		if (!now || !box) return;
		const r = now.el.getBoundingClientRect(), h = box.offsetHeight, w = Math.min(W, innerWidth - 24);
		const up = r.bottom + h + 12 > innerHeight && r.top - h - 8 > 0;
		const x = Math.max(12, Math.min(r.left - 14, innerWidth - w - 12));
		pos = { x, y: up ? r.top - h - 8 : r.bottom + 8, up, ox: r.left + r.width / 2 - x };
	});
	const text = $derived(now?.slug ? passage(now.slug, now.c!, now.v1!, Math.min(now.v2 ?? now.v1!, now.v1! + 5)) : null);
	$effect(() => { page.url.href; hidePeek(0); });
	const place = () => { if (box && now) { const r = now.el.getBoundingClientRect(); if (pos.up) pos.y = r.top - box.offsetHeight - 8; } };
</script>

{#if now}
	{#key now}
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div bind:this={box} class={['peek', { up: pos.up }]} role="tooltip" style="left:{pos.x}px;top:{pos.y}px;width:min({W}px, calc(100vw - 24px));transform-origin:{pos.ox}px {pos.up ? '100%' : '0'}" onmouseenter={keepPeek} onmouseleave={() => hidePeek()}>
			{#if now.html}
				<p class="peek-label">{now.label}</p>
				<p class="peek-text">{@html now.html}</p>
			{:else if text}
				<p class="peek-label"><a href={href(now.slug!, now.c!, now.v1, now.v2)}>{now.label}</a></p>
				{#await text}
					<p class="peek-text wait">Fetching the passage…</p>
				{:then vs}
					<p class="peek-text" {@attach place}>{#each vs as x}<sup>{x.v}</sup>{x.t}{' '}{/each}{#if (now.v2 ?? 0) > now.v1! + 5}<span class="quiet">…</span>{/if}</p>
				{:catch}
					<p class="peek-text wait">This passage could not be loaded. Check your connection.</p>
				{/await}
			{/if}
		</div>
	{/key}
{/if}
