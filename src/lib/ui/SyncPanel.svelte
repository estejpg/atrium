<script lang="ts">
	/* The account box on the notes page. Shown only when sync is switched on (flags.ts). */
	import { account, sendAheadAsNow, sendLink, signOut, syncNow } from '#lib/sync/sync.svelte.ts';
	import { SYNC } from '#lib/flags.ts';

	let email = $state('');
	const when = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
	function submit(e: SubmitEvent) { e.preventDefault(); if (email.trim()) sendLink(email); }
</script>

<section class="sync" aria-labelledby="sync-h">
	<h2 id="sync-h">Sync between devices</h2>
	{#if SYNC === 'memory'}<p class="quiet">Trial mode: nothing leaves this browser, and the account is forgotten when the page reloads.</p>{/if}
	{#if !account.ready}
		<p class="quiet">Checking…</p>
	{:else if account.signedIn}
		<p>Signed in as <b>{account.email ?? 'your account'}</b>. Your marks are kept on this device and copied to your account.</p>
		<p class="quiet" role="status">
			{#if account.busy}Syncing…{:else if account.last}Synced at {when(account.last)}.{/if}
		</p>
		{#if account.ahead.length}
			<div class="ahead" role="alert">
				<p>{account.ahead.length === 1 ? '1 mark has' : `${account.ahead.length} marks have`} a time more than a day ahead of the sync service, so {account.ahead.length === 1 ? 'it hasn’t' : 'they haven’t'} synced. This device’s date or time is probably wrong. {account.ahead.length === 1 ? 'It stays' : 'They stay'} here and will sync by themselves once the clocks agree.</p>
				<p>Once the date and time are right, you can send this device’s {account.ahead.length === 1 ? 'copy' : 'copies'} now. That replaces any newer change to {account.ahead.length === 1 ? 'that mark' : 'those marks'} from your other devices.</p>
				<button class="btn" onclick={sendAheadAsNow} disabled={account.busy}>Send as edited now</button>
			</div>
		{/if}
		{#if account.pending && !account.ahead.length && !account.busy}<p class="quiet">{account.pending === 1 ? '1 change hasn’t' : `${account.pending} changes haven’t`} reached your account yet. {account.pending === 1 ? 'It stays' : 'They stay'} here and will be sent again.</p>{/if}
		<button class="btn" onclick={syncNow} disabled={account.busy}>Sync now</button>
		<button class="plain" onclick={signOut}>Sign out on this device</button>
	{:else if account.sent}
		<p role="status">We sent a sign-in link to <b>{account.sent}</b>. Open it on this device to finish.</p>
		<button class="plain" onclick={() => (account.sent = '')}>Use another address</button>
	{:else}
		<p>Sign in with your email to keep your marks on every device. No password: we email you a link.</p>
		<form onsubmit={submit}>
			<label for="sync-email" class="vh">Email</label>
			<input id="sync-email" type="email" autocomplete="email" required bind:value={email} placeholder="you@example.com" />
			<button class="btn" type="submit">Email me a link</button>
		</form>
	{/if}
	{#if account.error}<p class="err" role="alert">{account.error}</p>{/if}
</section>

<style>
	.sync { margin: 2rem 0; padding: 1rem 1.25rem; border: 1px solid var(--line); border-radius: 0.5rem; }
	.sync h2 { margin-top: 0; }
	form { display: flex; gap: 0.5rem; flex-wrap: wrap; }
	input { flex: 1 1 14rem; font: inherit; padding: 0.35rem 0.5rem; }
	.err { font-weight: 600; }
	.ahead { margin: 0.75rem 0; padding: 0.5rem 0.75rem; border-left: 3px solid var(--line); }
</style>
