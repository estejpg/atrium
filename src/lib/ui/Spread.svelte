<script lang="ts">
	import { books, groups } from '#lib/bible.ts';

	/** Where a search occurs, by testament, section and book. Every line is also a filter. */
	let { byBook, scope, pick }: { byBook: number[]; scope: string; pick: (s: string) => void } = $props();
	const sum = (bs: { i: number }[]) => bs.reduce((n, b) => n + byBook[b.i], 0);
	const most = $derived(Math.max(1, ...byBook));
	const parts = $derived(['ot', 'nt'].map((t) => ({ t, name: t === 'ot' ? 'Old Testament' : 'New Testament', n: sum(books.filter((b) => (b.i < 39) === (t === 'ot'))), gs: groups.filter((g) => g.t === t).map((g) => ({ ...g, n: sum(g.books), bs: g.books.filter((b) => byBook[b.i]) })).filter((g) => g.n) })).filter((p) => p.n));
	const total = $derived(byBook.reduce((a, z) => a + z, 0));
</script>

<ul class="spread">
	<li><button class={['sl top', { on: !scope }]} aria-pressed={!scope} onclick={() => pick('')}><span>All of Scripture</span><span class="n">{total}</span></button></li>
	{#each parts as p (p.t)}
		<li>
			<button class={['sl top', { on: scope === p.t }]} aria-pressed={scope === p.t} onclick={() => pick(scope === p.t ? '' : p.t)}><span>{p.name}</span><span class="n">{p.n}</span></button>
			<ul>
				{#each p.gs as g (g.id)}
					<li>
						<button class={['sl', { on: scope === g.id }]} aria-pressed={scope === g.id} onclick={() => pick(scope === g.id ? '' : g.id)}><span>{g.name}</span><span class="n">{g.n}</span></button>
						<ul>
							{#each g.bs as b (b.slug)}
								<li><button class={['sl bk', { on: scope === b.slug }]} aria-pressed={scope === b.slug} onclick={() => pick(scope === b.slug ? '' : b.slug)} style="--w:{byBook[b.i] / most}"><span>{b.name}</span><span class="n">{byBook[b.i]}</span></button></li>
							{/each}
						</ul>
					</li>
				{/each}
			</ul>
		</li>
	{/each}
</ul>
