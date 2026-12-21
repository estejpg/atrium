<script lang="ts">
	let { data } = $props();
</script>

<svelte:head><title>Sources and licences · Atrium</title></svelte:head>

<div class="page prose">
	<h1>Sources and licences</h1>
	<p class="lede">Nothing in Atrium is typed in by hand. Each text comes from a published, openly licensed edition, fetched as a file, checked against a pinned checksum, and compared with an independent copy before it is shown.</p>

	<h2>Editions in use</h2>
	<div class="srcs">
		{#each data.sources as s}
			<article id={s.id}>
				<h3>{s.title} <span class="tag">{s.status === 'in use' ? 'In use' : 'Used to check'}</span></h3>
				<p>{s.what}.</p>
				<dl>
					<dt>Edition</dt><dd>{s.edition}</dd>
					<dt>Licence</dt><dd>{s.licence} · <a href={s.proof} rel="external">statement</a></dd>
					{#if s.note}<dt>Note</dt><dd>{s.note}</dd>{/if}
					{#each s.files as f}<dt>File</dt><dd><a href={f.url} rel="external">{f.file}</a>{#if f.sha256}<span class="hash" title="SHA-256">{f.sha256.slice(0, 12)}…</span>{:else if f.files}<span class="quiet"> {Object.keys(f.files).length} files, each pinned</span>{/if}</dd>{/each}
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
	<p class="quiet">The Greek differs from Nestle 1904 where the Berean tables follow later critical editions; the Hebrew differs from the Open Scriptures copy mostly in how a few words are split or spelled (qere and ketiv). Every difference is listed in <code>docs/verification.json</code>.</p>

	<h2>Credits</h2>
	<p>Lexicon entries are from the STEPBible brief lexicons by Tyndale House, Cambridge, <a href="https://www.stepbible.org" rel="external">STEP Bible</a>, under CC BY 4.0. Cross-references are from <a href="https://www.openbible.info/labs/cross-references/" rel="external">OpenBible.info</a>, under CC BY. Initials and borders are drawn for Atrium; their letterforms are from Uncial Antiqua and Gentium Book Plus, both under the SIL Open Font License, as are the text faces Gentium Book Plus, Barlow and Noto Serif Hebrew.</p>
</div>
