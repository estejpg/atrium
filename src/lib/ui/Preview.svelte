<script lang="ts">
	/** The link preview for a page: its title and its opening words, as a chat app or social site shows them.
	 *  No address or picture yet: both need the public domain, which is still to be chosen. */
	import { clip } from '#lib/preview.ts';
	let { title, text }: { title: string; text: string } = $props();
</script>

<svelte:head>
	<meta property="og:site_name" content="Atrium" />
	<meta property="og:type" content="article" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={clip(text)} />
	<meta name="twitter:card" content="summary" />
</svelte:head>
