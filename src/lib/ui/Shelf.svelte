<script lang="ts">
	/** The works of a shelf, by group: when, by whom, in what languages, and which are only linked to. */
	import { byId, at, langsOf, host, type Shelf } from '#lib/works.ts';
	let { shelf, level = 2 }: { shelf: Shelf; level?: 2 | 3 } = $props();
</script>

{#each shelf.groups as g (g.name)}
	<section class="works" aria-labelledby={shelf.groups.length > 1 ? undefined : 'shelf'}>
		{#if shelf.groups.length > 1}<svelte:element this={`h${level}`}>{g.name}</svelte:element>{/if}
		<ul>
			{#each g.works as id (id)}
				{const w = $derived(byId.get(id)!)}
				<li>
					<a href={at(w)}><span class="wt">{w.title}</span>{#if w.author}<span class="quiet">{w.author}</span>{/if}</a>
					<span class="quiet wd">{w.date ?? ''}</span>
					<span class="quiet wl">{w.eds.length ? langsOf(w).join(', ') : w.out ? `Official text at ${host(w.out)}` : 'Not kept here'}</span>
				</li>
			{/each}
		</ul>
	</section>
{/each}
