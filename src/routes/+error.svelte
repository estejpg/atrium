<script lang="ts">
	import { page } from '$app/state';
	import { bySlug, href } from '#lib/bible.ts';
	const book = $derived(bySlug.get(page.params.book ?? '') ?? bySlug.get(page.url.pathname.split('/')[2] ?? ''));
</script>

<svelte:head><title>Not found · Atrium</title></svelte:head>
<div class="page prose">
	<p><span class="sprite lamp" style="--z:4" aria-hidden="true"></span></p>
	<h1>{page.status === 404 ? 'There is nothing at this address' : 'This page could not be opened'}</h1>
	<p class="lede">{#if page.status === 404 && book}{book.name} has {book.ch} {book.ch === 1 ? 'chapter' : 'chapters'}.{:else if page.status === 404}The address may have been mistyped.{:else}Check your connection, then try again.{/if}</p>
	<p>{#if book}<a href={href(book.slug, 1)}>Open {book.name}</a> or{' '}{/if}<a href="/">go to the library</a>.</p>
</div>
