/* The supporter box in a build with VITE_ATRIUM_SYNC=memory, VITE_ATRIUM_SUPPORT=test and a test-mode Payment Link.
   Run on /notes after tests/sync-on.js. The Stripe link is checked, never opened. Returns { check: 'pass' | 'FAIL …' }. */
(async () => {
	const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
	const res = {}, ok = (n, v, x) => (res[n] = v ? 'pass' : 'FAIL ' + JSON.stringify(x ?? ''));
	const until = async (f) => { for (let i = 0; i < 80; i++) { if (f()) return true; await wait(75); } return false; };
	const box = () => $('.support')?.textContent ?? '';
	const link = () => $('.support a.btn');

	ok('the supporter box is there', await until(() => !!$('#support-h')));
	ok('it says no money moves', /Test mode/.test(box()) && /No money moves/.test(box()), box());
	ok('signed out, it asks to sign in first', /Sign in above first/.test(box()), box());
	const out = new URL(link()?.href ?? 'http://x');
	ok('signed out, the link carries no account', out.hostname === 'buy.stripe.com' && out.pathname.startsWith('/test_') && !out.searchParams.has('client_reference_id'), out.href);

	const field = $('#sync-email');
	field.value = 'reader@example.com'; field.dispatchEvent(new Event('input', { bubbles: true }));
	$('.sync form button[type=submit]').click();
	await until(() => /Signed in as/.test($('.sync')?.textContent ?? ''));
	const inn = new URL(link()?.href ?? 'http://x');
	ok('signed in, the link carries the account and email', inn.searchParams.get('client_reference_id') === 'reader-example-com' && inn.searchParams.get('prefilled_email') === 'reader@example.com', inn.href);
	ok('not yet a supporter', !/you are a supporter/.test(box()), box());

	$$('.support .plain').find((b) => /Pretend the payment/.test(b.textContent)).click();
	ok('after the payment, the date shows', await until(() => /you are a supporter until/.test(box())), box());
	ok('and the link is gone', !link());

	// what a cancellation leaves: the date in the past, so the box asks again
	globalThis.atriumTrialServer.supporters.set('reader-example-com', new Date(Date.now() - 1000).toISOString());
	$$('.sync .btn').find((b) => b.textContent.trim() === 'Sync now').click();
	ok('a lapsed date no longer counts', await until(() => !!link() && !/you are a supporter/.test(box())), box());
	return res;
})();
