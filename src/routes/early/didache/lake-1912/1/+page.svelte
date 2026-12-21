<script lang="ts">
	let { data } = $props();
	const reading = $derived(data.reading);
</script>

<svelte:head><title>Didache I.1 · Kirsopp Lake (1912) · Atrium</title></svelte:head>

<article class="page prose" lang={reading.language}>
	<p class="quiet">Early Church · English excerpt</p>
	<h1>Didache</h1>
	<p class="edition">{reading.edition}</p>

	<h2>{reading.chapter.heading}</h2>
	{#each reading.chapter.sections as section (section.number)}
		<section id="s{section.number}" aria-label="Section {section.number}">
			<p class="margin">{section.marginalHeading}</p>
			<p class="passage"><a href="#s{section.number}" aria-label="Link to section {section.number}">{section.number}</a> <span>{section.text}</span></p>
		</section>
	{/each}

	<footer>
		<p>Only I.1 is included. The marginal heading appears above the text.</p>
		<p>{reading.licence}. Transcription by <a href={reading.proof} rel="external">Wikisource contributors</a> (revision {reading.proof.split('/').at(-1)}).</p>
		<p>Collated with the <a class="printed" href={reading.printed.url} rel="external">printed page</a> (1912, p. {reading.printed.page}) and checked against <a href={reading.checkedAgainst} rel="external">Early Christian Writings</a>. <a href="/sources#{reading.editionId}">Edition and source files</a></p>
	</footer>
</article>

<style>
	article { max-width: 46rem; }
	h1 { margin-top: 6px; }
	.margin { color: var(--rubric); font: italic 18px/1.4 var(--serif); }
	.passage { margin-top: 8px; font: var(--size)/var(--lead) var(--read); }
	.passage a { color: var(--rubric); font: 500 14px var(--ui); vertical-align: super; }
	footer { border-top: 1px solid var(--line); margin-top: 40px; padding-top: 12px; color: var(--quiet); font-size: 14px; line-height: 1.55; }
	footer p + p { margin-top: 6px; }
</style>
