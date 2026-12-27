<script lang="ts">
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import Icon from '#lib/ui/Icon.svelte';
	import calendar from '#lib/mcheyne.json';
	import { books, href } from '#lib/bible.ts';
	import { parse, dayOf, dateOf, key, fromKey } from '#lib/plan.ts';

	const byName = new Map(books.map((b) => [b.name, b.slug]));
	const now = () => new Date();
	const today = () => dayOf(now().getMonth() + 1, now().getDate());
	/** The calendar's day, set once the browser says what day it is (a built page cannot know). */
	let n = $state(-1), leapDay = $state(false);
	$effect(() => {
		const asked = new URLSearchParams(location.search).get('d');
		n = fromKey(asked) ?? today();
		leapDay = asked ? asked === '02-29' : now().getMonth() === 1 && now().getDate() === 29;
	});
	const readings = $derived(n < 0 ? [] : calendar.days[n].map((label) => ({ label, parts: parse(label, (x) => byName.get(x)) ?? [] })));
	const named = $derived.by(() => {
		if (n < 0) return '';
		const { month, day } = leapDay ? { month: 2, day: 29 } : dateOf(n);
		return new Date(2000, month - 1, day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
	});
	function go(to: number) {
		n = (to + 365) % 365; leapDay = false;
		const u = new URL(location.href);
		u.searchParams.set('d', key(n));
		replaceState(u.pathname + u.search, page.state);
	}

	/* --- what the reader has read, kept on this device --------------------------- */
	const STORE = 'atrium.plan';
	let done: Record<string, number[]> = $state({});
	$effect(() => { try { done = JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { done = {}; } });
	const isDone = (i: number) => n >= 0 && !!done[key(n)]?.includes(i);
	function toggle(i: number) {
		const k = key(n), s = new Set(done[k] ?? []);
		if (s.has(i)) s.delete(i); else s.add(i);
		const next = { ...done, [k]: [...s].sort() };
		if (!s.size) delete next[k];
		done = next;
		try { localStorage.setItem(STORE, JSON.stringify(done)); } catch {}
	}
	const count = $derived(Object.values(done).reduce((a, d) => a + d.length, 0));
</script>

<svelte:head>
	<title>Daily reading · Atrium</title>
	<meta name="description" content="Robert Murray M'Cheyne's calendar of daily readings (1842): four chapters a day, the Old Testament once and the New Testament and Psalms twice in a year." />
</svelte:head>

<article class="page prose plan">
	<p class="quiet">Daily reading · M’Cheyne’s calendar, 1842</p>
	<h1>{named || 'Today'}</h1>
	<nav class="day" aria-label="Choose a day">
		<button class="btn" onclick={() => go(n - 1)} aria-label="The day before"><Icon name="prev" size={14} /></button>
		<button class="btn" onclick={() => go(today())} disabled={n === today() && !leapDay}>Today</button>
		<button class="btn" onclick={() => go(n + 1)} aria-label="The next day"><Icon name="next" size={14} /></button>
	</nav>
	{#if leapDay}<p class="quiet">The calendar has no readings of its own for 29 February. These are the 28th’s, or a day to catch up.</p>{/if}
	{#if n >= 0}
		{#each [['With the family', 0], ['On your own', 2]] as [title, at] (at)}
			<section>
				<h2>{title}</h2>
				<ul class="readings">
					{#each readings.slice(+at, +at + 2) as r, j (r.label)}
						{@const i = +at + j}
						{@const first = r.parts[0]}
						<li class={[{ done: isDone(i) }]}>
							<input type="checkbox" id="read-{i}" checked={isDone(i)} onchange={() => toggle(i)} />
							<label for="read-{i}" class="vh">Read {r.label}</label>
							{#if first}<a href={href(first.slug, first.c, first.v1, first.c2 ? undefined : first.v2)}>{r.label}</a>{#each r.parts.slice(1) as p (p.c)}{' '}<a class="quiet" href={href(p.slug, p.c)}>and {p.c}</a>{/each}{:else}{r.label}{/if}
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	{:else}
		<p class="waiting"><span class="sprite lamp" aria-hidden="true"></span>Finding today’s readings…</p>
	{/if}
	<p class="quiet">{calendar.about} Tick a reading to mark it read; the ticks are kept on this device{count ? `, ${count} so far` : ''}.</p>
	<p class="quiet colophon">{calendar.source}</p>
</article>
