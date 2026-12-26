<script lang="ts">
	import { visit } from '#lib/works.ts';
	let { data } = $props();
</script>

<svelte:head><title>Sources and licences · Atrium</title></svelte:head>

<div class="page prose">
	<h1>Sources and licences</h1>
	<p class="lede">These checks cover the 66 books of the Berean Standard Bible. The library catalog lists two additional works without their texts.</p>

	<h2>Editions in use</h2>
	<div class="srcs">
		{#each data.sources as s}
			<article id={s.id}>
				<h3>{s.title} <span class="tag">{s.status === 'in use' ? 'In use' : s.status === 'trial' ? 'Research only' : 'Used to check'}</span></h3>
				<p>{s.what}.</p>
				<dl>
					<dt>Edition</dt><dd>{s.edition}</dd>
					<dt>Licence</dt><dd>{s.licence} · {#if s.proof}<a href={visit(s.proof)} rel="external">statement</a>{:else}Pending{/if}</dd>
					{#if s.note}<dt>Note</dt><dd>{s.note}</dd>{/if}
					{#each s.files as f}<dt>File</dt><dd>{#if f.url}<a href={visit(f.url)} rel="external">{f.file}</a>{:else}{f.file}{/if}{#if f.sha256}<span class="hash" title="SHA-256">{f.sha256.slice(0, 12)}…</span>{:else if f.files}<span class="quiet"> {Object.keys(f.files).length} files, each pinned</span>{/if}</dd>{/each}
					<dt>Retrieved</dt><dd>{s.retrieved}</dd>
				</dl>
			</article>
		{/each}
	</div>

	<h2>How the text was checked</h2>
	<table class="checks">
		<thead><tr><th>Check</th><th>Result</th></tr></thead>
		<tbody>
			{#each data.checks as r}
				<tr><td>{r.name}</td><td>{#if r.of}{r.match?.toLocaleString()} of {r.of.toLocaleString()} <span class="quiet">({r.percent}%)</span>{:else}{r.count?.toLocaleString()}{/if}</td></tr>
			{/each}
		</tbody>
	</table>
	<p class="quiet">Normalized English is compared against the same publisher. Greek and Hebrew comparison witnesses differ. Reports show totals and up to 400 samples per check, with no vowel-point examples. Unresolved data remains under review.</p>

	<h2>Credits</h2>
	<p>Font notices · <a href="/notices/OFL-Departure-Mono.txt">OFL-Departure-Mono</a> · <a href="/notices/OFL-EB-Garamond.txt">OFL-EB-Garamond</a> · <a href="/notices/OFL-Source-Sans-3.txt">OFL-Source-Sans-3</a> · <a href="/notices/gentium-book-plus.txt">gentium-book-plus</a> · <a href="/notices/noto-serif-hebrew.txt">noto-serif-hebrew</a></p>
	<p>Brief lexicon entries, extended Strong’s numbers, word divisions and the record of which editions print each word are from <a href="https://www.stepbible.org" rel="external">STEP Bible</a>, made at Tyndale House, Cambridge, under CC BY 4.0. Hebrew parsing for comparison, and the text files of Strong’s Hebrew dictionary and of Brown, Driver and Briggs, are from <a href="https://github.com/openscriptures" rel="external">Open Scriptures</a>, under CC BY 4.0. Hand-made links between Greek or Hebrew and the English are from <a href="https://github.com/Clear-Bible/Alignments" rel="external">Clear Bible</a>, under CC BY 4.0. Cross-references are from <a href="https://www.openbible.info/labs/cross-references/" rel="external">OpenBible.info</a>, under CC BY. Atrium joins these to the words of its text and shortens them; the mistakes in that are Atrium’s.</p>
	<p>The typefaces are Gentium Book Plus for reading, EB Garamond for titles, Source Sans 3 for the interface, Noto Serif Hebrew for Hebrew and Departure Mono for codes and counts, all under the SIL Open Font License. Initials, borders and the small pixel pictures are drawn for Atrium; the initials’ letterforms are from Uncial Antiqua and Gentium Book Plus.</p>
	<p>Review the experimental Scripture <a href="/api">API</a>.</p>
</div>
