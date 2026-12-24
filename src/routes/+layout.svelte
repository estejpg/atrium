<script lang="ts">
	import '../app.css';
	import '@fontsource/barlow/400.css';
	import '@fontsource/barlow/500.css';
	import '@fontsource/gentium-book-plus/400.css';
	import '@fontsource/gentium-book-plus/400-italic.css';
	import '@fontsource/gentium-book-plus/700.css';
	import '@fontsource-variable/noto-serif-hebrew';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { afterNavigate } from '$app/navigation';
	import Sidebar from '#lib/ui/Sidebar.svelte';
	import Palette from '#lib/ui/Palette.svelte';
	import Peek from '#lib/ui/Peek.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { prefs, loadPrefs, applyPrefs, loadPlace } from '#lib/prefs.svelte.ts';
	import { ui, peek, hidePeek } from '#lib/study.svelte.ts';
	import { loadMarks } from '#lib/marks.svelte.ts';

	let { children } = $props();
	let ready = $state(false);
	const reader = $derived(!!page.route.id?.startsWith('/bible') && !page.error);
	onMount(() => {
		loadPrefs(); loadPlace(); loadMarks(); ready = ui.ready = true;
		const mq = matchMedia('(prefers-color-scheme: dark)');
		const on = () => applyPrefs();
		mq.addEventListener('change', on);
		requestAnimationFrame(() => document.documentElement.classList.add('moving')); // no slide on first paint
		return () => mq.removeEventListener('change', on);
	});
	$effect(() => { if (ready) applyPrefs(); });
	afterNavigate(() => (ui.drawer = false));

	/** Escape closes one thing at a time, the top one first, before the page or a field hears of it. A dialog sees to its own. */
	function escape(e: KeyboardEvent) {
		if (e.key !== 'Escape' || (e.target as HTMLElement).closest?.('dialog')) return;
		if (peek.now) hidePeek(0);
		else if (ui.drawer) ui.drawer = false;
		else return;
		e.preventDefault(); e.stopPropagation();
	}
	function keys(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ui.palette = !ui.palette; return; }
		if (t.closest?.('input,textarea,select,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
		if ('[]\\'.includes(e.key)) hidePeek(0);
		if (e.key === '/') { e.preventDefault(); const f = page.route.id === '/search' && document.getElementById('q'); if (f) f.focus(); else ui.palette = true; }
		else if (e.key === '[') prefs.left = !prefs.left;
		else if (e.key === ']') prefs.right = !prefs.right;
		else if (e.key === '\\') { const any = prefs.left || prefs.right; prefs.left = prefs.right = !any; }
	}
</script>

<svelte:window onkeydown={keys} onkeydowncapture={escape} />
<a class="skip" href="#main">Skip to the text</a>
<div class={['shell', { 'has-right': reader }]}>
	<aside class="left" aria-label="Library" inert={!prefs.left && ready ? true : undefined}>
		<Sidebar />
	</aside>
	<button class="ib side-toggle" aria-label={prefs.left ? 'Hide the library' : 'Show the library'} aria-pressed={prefs.left} title="Library  [" onclick={() => (prefs.left = !prefs.left)}><Icon name="left" /></button>
	<main id="main">
		{#if !reader}<div class="topbar"><button class="ib" aria-label="Open the library" onclick={() => (ui.drawer = true)}><Icon name="menu" /></button><a href="/">Atrium</a></div>{/if}
		{@render children()}
	</main>
</div>
{#if ui.drawer}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (for the pointer only: Escape and the Close button do the same) -->
	<div class="drawer-scrim" onclick={() => (ui.drawer = false)}></div>
	<aside class="drawer" aria-label="Library"><Sidebar drawer /></aside>
{/if}
<Palette />
<Peek />
{#if ui.said}<p class="toast" role="status">{ui.said}</p>{/if}
