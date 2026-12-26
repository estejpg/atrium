<script lang="ts">
	/** A work's contents inside the sidebar tree: branches that open, long runs of numbers as a grid that names the one pointed at. */
	import { untrack } from 'svelte';
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import Icon from './Icon.svelte';
	import Contents from './Contents.svelte';
	import { at, type Node, type Work } from '#lib/works.ts';

	let { w, nodes, here, shut, path = '' }: { w: Work; nodes: Node[]; here: string; shut: () => void; path?: string } = $props();
	const has = (n: Node): boolean => n.page === here || !!n.kids?.some(has);
	let open: Record<number, boolean> = $state({});
	// where you are is open. What the tree opened for that folds away again; what the reader opened stays
	let was = -1, auto = -1;
	$effect.pre(() => {
		const i = nodes.findIndex((n) => n.kids && has(n));
		untrack(() => {
			if (i === was) return;
			if (auto >= 0) { open[auto] = false; auto = -1; }
			if (i >= 0 && !open[i]) { open[i] = true; auto = i; }
			was = i;
		});
	});
	function toggle(i: number) { open[i] = !open[i]; if (auto === i) auto = -1; }
	const ms = (n: number) => (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : n);
	// a finger cannot point without choosing: there, pages that have titles are listed with them
	const points = typeof matchMedia === 'undefined' || matchMedia('(hover: hover)').matches;
	const titled = $derived(nodes.some((n) => n.title));
	const numbers = $derived(nodes.length > (titled ? 7 : 2) && (points || !titled) && nodes.every((n) => n.page && !n.kids && n.short && n.short.length < 5));
	const name = (n: Node) => [n.label, n.title].filter(Boolean).join(', ');
	let over = $state(-1);
	const shown = $derived(nodes[over] ?? nodes.find((n) => n.page === here));
	const bare = (n: Node) => n.title && n.short && n.page ? n.short : '';
</script>

{#if numbers}
	<div class="chs" role="group" aria-label="Pages" onmouseleave={() => (over = -1)} onfocusout={() => (over = -1)}>
		{#each nodes as n, i (n.page)}<a href={at(w, n.page)} aria-label={name(n)} aria-current={n.page === here ? 'page' : undefined} onclick={shut} onmouseenter={() => (over = i)} onfocus={() => (over = i)}>{n.short}</a>{/each}
	</div>
	{#if titled}<p class="named" aria-hidden="true">{shown ? `${shown.short} ${shown.title ?? ''}` : ''}</p>{/if}
{:else}
	<ul>
		{#each nodes as n, i (path + i)}
			<li>
				{#if n.kids}
					<button class={['row', { here: !open[i] && has(n) }]} aria-expanded={!!open[i]} onclick={() => toggle(i)}><span class={['box', { open: open[i] }]} aria-hidden="true"></span><span>{n.title || n.label}{#if n.title && n.label !== n.title}<small>{n.label}</small>{/if}</span></button>
					{#if open[i]}<div transition:slide={{ duration: ms(180), easing: cubicOut }}>{#if n.page}<ul><li><a class="row" href={at(w, n.page)} aria-current={n.page === here ? 'page' : undefined} onclick={shut}><span>{n.label}</span></a></li></ul>{/if}<Contents {w} nodes={n.kids} {here} {shut} path="{path}{i}." /></div>{/if}
				{:else if n.page}
					<a class="row" href={at(w, n.page)} aria-label={name(n)} aria-current={n.page === here ? 'page' : undefined} onclick={shut}>{#if bare(n)}<span class="no">{bare(n)}</span>{/if}<span>{n.title || n.label}</span></a>
				{:else if n.url}
					<a class="row" href={n.url} rel="external noopener"><span>{n.title || n.label}{#if n.title && n.label !== n.title}<small>{n.short || n.label}</small>{/if}</span><Icon name="out" size={12} /></a>
				{:else}
					<p class="row quiet"><span>{n.title || n.label}{#if n.title && n.label !== n.title}<small>{n.short || n.label}</small>{/if}</span></p>
				{/if}
			</li>
		{/each}
	</ul>
{/if}
