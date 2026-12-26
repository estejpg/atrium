<script lang="ts">
	let { data } = $props();
	const sample = `const url = '/data/bible/john/3.json';
const chapter = await (await fetch(url)).json();

const words = chapter.blocks
  .flatMap((b) => b.r ?? [])
  .filter((run) => run.v === 16)
  .flatMap((run) => run.t)
  .filter((w) => w[3])                // words with Greek behind them
  .sort((a, b) => a[7] - b[7]);       // Greek order

words.map((w) => [w[3], w[6], chapter.p[w[5]]]);`;
</script>

<svelte:head><title>API · Atrium</title><meta name="description" content="Private review of Scripture data formats." /></svelte:head>

<div class="page prose wide">
	<p>Private schema review only. Public endpoints and cross-origin distribution are disabled.</p>
	<h1>API</h1>
	<p class="lede">These examples describe the 66-book Scripture data in this local build. Version 1 is under review. Other editions have separate identifiers and permissions.</p>

	<h2>Addresses</h2>
	<div class="srcs">
		{#each data.ends as e}
			<article>
				<h3><code>/data{e.path}</code></h3>
				<p>{e.about}.</p>
				<dl><dt>Licence</dt><dd>{e.licence}</dd><dt>Example</dt><dd><a href={e.example ?? `/data${e.path}`} rel="external">{e.example ?? `/data${e.path}`}</a></dd></dl>
			</article>
		{/each}
	</div>

	<h2>A word</h2>
	<p>Each word of a chapter is a short list. These are its places, in order:</p>
	<ol class="places" start="0">{#each data.word as w, i}<li value={i}>{w}</li>{/each}</ol>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<pre tabindex="0" aria-label="Example program">{sample}</pre>
	<p>The full description, for programs, is <a href="/data/openapi.json" rel="external">openapi.json</a> (OpenAPI 3.1). The distribution notice is <a href="/llms.txt" rel="external">llms.txt</a>.</p>

	<h2>Credit and limits</h2>
	<p>{data.credit}. {data.changes}</p>
	<p>The accuracy of each part is on the <a href="/sources">Sources</a> page, and comparison results are in <a href="/data/checks.json" rel="external">checks.json</a>. Where two sources disagree, the evidence files hold both answers. Please pass the disagreement on.</p>
</div>
