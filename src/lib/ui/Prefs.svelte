<script lang="ts">
	import { prefs, resetPrefs } from '#lib/prefs.svelte.ts';
	import { ui } from '#lib/study.svelte.ts';
	let { scripture = true, canPage = true, paged = true }: { scripture?: boolean; canPage?: boolean; paged?: boolean } = $props();
	/** Left alone, the layout is pages where there is room for a spread and a scroll where there is not. */
	const now = (key: 'theme' | 'face' | 'layout') => (key === 'layout' && prefs.layout === 'auto' ? (paged ? 'pages' : 'scroll') : prefs[key]);
	let el: HTMLDivElement | undefined = $state();
	$effect(() => {
		if (!ui.prefs) return;
		const off = (e: PointerEvent) => { const t = e.target as Element; if (!el?.contains(t) && !t.closest('[data-prefs]')) ui.prefs = false; };
		addEventListener('pointerdown', off); return () => removeEventListener('pointerdown', off);
	});
</script>

{#snippet pick(name: string, key: 'theme' | 'face' | 'layout', opts: [string, string][])}
	<fieldset><legend>{name}</legend><div class="seg">{#each opts as [v, label]}<label class={[{ on: now(key) === v }]}><input type="radio" name={key} value={v} checked={now(key) === v} onchange={() => ((prefs as any)[key] = v)} />{label}</label>{/each}</div></fieldset>
{/snippet}
{#snippet flag(key: 'headings' | 'numbers' | 'notes' | 'refs' | 'ornament' | 'translit' | 'gloss' | 'lemma' | 'meaning' | 'strongs' | 'parsing' | 'order', label: string)}
	<label class="flag"><input type="checkbox" bind:checked={prefs[key]} /><span>{label}</span></label>
{/snippet}

{#if ui.prefs}
	<div bind:this={el} class="prefs" role="dialog" aria-label="Reading settings">
		{@render pick('Theme', 'theme', [['auto', 'Auto'], ['light', 'Light'], ['sepia', 'Sepia'], ['dark', 'Dark']])}
		{@render pick('Type', 'face', [['serif', 'Gentium'], ['garamond', 'Garamond'], ['sans', 'Sans']])}
		<label class="range"><span>Size</span><input type="range" min="15" max="27" step="1" bind:value={prefs.size} /><output>{prefs.size}</output></label>
		<label class="range"><span>Line height</span><input type="range" min="1.35" max="2" step="0.05" bind:value={prefs.lead} /><output>{prefs.lead.toFixed(2)}</output></label>
		{#if canPage}{@render pick('Layout', 'layout', [['pages', 'Pages'], ['scroll', 'Scroll']])}{/if}
		{#if scripture}
			<fieldset class="flags"><legend>Show</legend>
				{@render flag('headings', 'Headings')}{@render flag('numbers', 'Verse numbers')}{@render flag('refs', 'Parallel passages')}{@render flag('notes', 'Footnotes')}{@render flag('ornament', 'Ornament')}
			</fieldset>
			{#if prefs.view === 'il' || prefs.view === 'ri'}
				<fieldset class="flags"><legend>Under each word</legend>
					{@render flag('translit', 'Transliteration')}{#if prefs.view === 'il'}{@render flag('gloss', 'English')}{/if}{@render flag('lemma', 'Dictionary form')}{@render flag('meaning', 'Its meaning')}{@render flag('strongs', 'Strong’s number')}{@render flag('parsing', 'Parsing')}{#if prefs.view === 'ri'}{@render flag('order', 'Original order')}{/if}
				</fieldset>
			{/if}
		{/if}
		<button class="plain" onclick={resetPrefs}>Reset reading settings</button>
	</div>
{/if}
