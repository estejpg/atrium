<script lang="ts">
	/* "Become a supporter", on the notes page. Shown only when VITE_ATRIUM_SUPPORT=test (flags.ts),
	   and only with a Stripe test-mode Payment Link: no real money can move through it. */
	import { onMount } from 'svelte';
	import { SUPPORTER_LINK, SYNC } from '#lib/flags.ts';
	import { account, checkSupport, currentBackend } from '#lib/sync/sync.svelte.ts';
	import { MemoryBackend } from '#lib/sync/memory.ts';
	import { checkoutUrl, supporting } from '#lib/support/checkout.ts';

	let back = $state(false);
	const url = $derived(checkoutUrl(SUPPORTER_LINK, account.signedIn && account.id ? { id: account.id, email: account.email } : null));
	const until = $derived(supporting(account.supporterUntil) ? new Date(account.supporterUntil!).toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' }) : '');
	const trial = $derived(currentBackend() instanceof MemoryBackend && account.signedIn);

	onMount(() => {
		// Stripe sends the reader back here after paying (set as the Payment Link's confirmation page)
		const q = new URLSearchParams(location.search);
		if (q.has('supported')) {
			back = true;
			q.delete('supported');
			history.replaceState(history.state, '', location.pathname + (q.toString() ? `?${q}` : ''));
			setTimeout(checkSupport, 4000);
		}
	});
	/** Trial mode only: what the webhook would do after a payment. */
	async function pretend() {
		const be = currentBackend();
		if (!(be instanceof MemoryBackend) || !account.id) return;
		be.server.supporters.set(account.id, new Date(Date.now() + 365 * 86_400_000).toISOString());
		await checkSupport();
	}
</script>

<section class="support" aria-labelledby="support-h">
	<h2 id="support-h">Support Atrium</h2>
	<p class="quiet"><b>Test mode.</b> No money moves. Stripe's test card is 4242 4242 4242 4242, with any future date and any three digits.</p>
	{#if until}
		<p>Thank you: you are a supporter until {until}.</p>
	{:else}
		{#if back}<p role="status">Thank you. It can take a minute for your support to show here.</p>{/if}
		<p>Atrium is free to read. Supporters keep it that way, and get sync on every device.</p>
		{#if SYNC && !account.signedIn}<p class="quiet">Sign in above first, so your support is linked to your account.</p>{/if}
		{#if url}<a class="btn" href={url} rel="noopener">Become a supporter</a>{/if}
		{#if trial}<button class="plain" onclick={pretend}>Pretend the payment went through</button>{/if}
	{/if}
</section>

<style>
	.support { margin: 2rem 0; padding: 1rem 1.25rem; border: 1px solid var(--line); border-radius: 0.5rem; }
	.support h2 { margin-top: 0; }
</style>
