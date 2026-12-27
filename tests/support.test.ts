import assert from 'node:assert/strict';
/* The supporter checkout and the Stripe webhook's rules, in test mode. No network, no keys.
   Run with:  node --test tests/support.test.ts   (or npm test) */
import { describe, it } from 'node:test';
import { apply, change, signForTest, supporterUntil, verifySignature, GRACE_DAYS, ONE_TIME_DAYS, type Entitlement } from '../backend/supabase/functions/_shared/stripe.ts';
import { checkoutUrl, supporting } from '../src/lib/support/checkout.ts';
import { supportMode } from '../src/lib/flags.ts';
import { MemoryBackend, MemoryServer } from '../src/lib/sync/memory.ts';

const DAY = 86_400_000;
const USER = '3f2b1c4d-1111-4222-8333-944445555666';
const TEST_LINK = 'https://buy.stripe.com/test_abc123';

describe('switch', () => {
	it('is on only in test mode with a test-mode link', () => {
		assert.equal(supportMode({}), null);
		assert.equal(supportMode({ VITE_ATRIUM_SUPPORT: 'test' }), null);
		assert.equal(supportMode({ VITE_ATRIUM_SUPPORT: 'test', VITE_STRIPE_SUPPORTER_LINK: 'https://buy.stripe.com/abc123' }), null, 'a live link is refused');
		assert.equal(supportMode({ VITE_ATRIUM_SUPPORT: 'test', VITE_STRIPE_SUPPORTER_LINK: 'https://evil.example/test_abc' }), null);
		assert.equal(supportMode({ VITE_ATRIUM_SUPPORT: 'live', VITE_STRIPE_SUPPORTER_LINK: TEST_LINK }), null);
		assert.equal(supportMode({ VITE_ATRIUM_SUPPORT: 'test', VITE_STRIPE_SUPPORTER_LINK: TEST_LINK }), 'test');
	});
});

describe('checkout link', () => {
	it('carries the account id and email so the webhook knows whose account it is', () => {
		const u = new URL(checkoutUrl(TEST_LINK, { id: USER, email: 'reader@example.com' })!);
		assert.equal(u.origin + u.pathname, TEST_LINK);
		assert.equal(u.searchParams.get('client_reference_id'), USER);
		assert.equal(u.searchParams.get('prefilled_email'), 'reader@example.com');
	});
	it('works without an account, and refuses anything but a test-mode Stripe link', () => {
		assert.equal(checkoutUrl(TEST_LINK, null), TEST_LINK);
		assert.equal(checkoutUrl('https://buy.stripe.com/live123', null), null);
		assert.equal(new URL(checkoutUrl(TEST_LINK, { id: 'bad id!', email: null })!).searchParams.has('client_reference_id'), false);
	});
	it('reads a supporter date', () => {
		assert.equal(supporting(null), false);
		assert.equal(supporting(new Date(Date.now() + DAY).toISOString()), true);
		assert.equal(supporting(new Date(Date.now() - DAY).toISOString()), false);
	});
});

describe('webhook signature', () => {
	const body = JSON.stringify({ type: 'invoice.paid' }), secret = 'whsec_test_secret';
	it('accepts Stripe’s signature and refuses a wrong one, an old one or none', async () => {
		const now = 1_800_000_000;
		const header = await signForTest(body, secret, now);
		assert.equal(await verifySignature(body, header, secret, now + 10), true);
		assert.equal(await verifySignature(body + ' ', header, secret, now), false, 'body changed');
		assert.equal(await verifySignature(body, header, 'whsec_other', now), false, 'other secret');
		assert.equal(await verifySignature(body, header, secret, now + 301), false, 'too old');
		assert.equal(await verifySignature(body, null, secret, now), false);
		assert.equal(await verifySignature(body, header, '', now), false);
		assert.equal(await verifySignature(body, `t=${now},v1=00`, secret, now), false);
	});
	it('accepts any of several v1 signatures, as during a secret change', async () => {
		const now = 1_800_000_000;
		const good = (await signForTest(body, secret, now)).split(',')[1];
		assert.equal(await verifySignature(body, `t=${now},v1=deadbeef,${good}`, secret, now), true);
	});
});

describe('webhook events', () => {
	const t = Date.parse('2026-12-26T00:00:00Z') / 1000;
	const ev = (type: string, object: object, more: object = {}) => ({ id: 'evt_1', type, created: t, livemode: false, data: { object }, ...more });
	it('a completed subscription checkout links the account and names the subscription', () => {
		assert.deepEqual(change(ev('checkout.session.completed', { client_reference_id: USER, customer: 'cus_1', subscription: 'sub_1', mode: 'subscription', payment_status: 'paid' })),
			{ do: 'link', event: 'evt_1', user: USER, customer: 'cus_1', grant: { source: 'sub_1', kind: 'subscription', until: null, ended: null } });
	});
	it('a one-time payment is a year from the event that says it was paid, not from the session or from handling', () => {
		const c = change(ev('checkout.session.completed', { id: 'cs_1', created: t - 3 * 86400, client_reference_id: USER, customer: null, mode: 'payment', payment_status: 'paid' }));
		assert.deepEqual(c, { do: 'link', event: 'evt_1', user: USER, customer: null, grant: { source: 'cs_1', kind: 'one_time', until: new Date(t * 1000 + ONE_TIME_DAYS * DAY).toISOString(), ended: null } });
	});
	it('an unpaid checkout links the customer but grants nothing; a payment that clears later grants from then', () => {
		assert.deepEqual(change(ev('checkout.session.completed', { id: 'cs_1', client_reference_id: USER, customer: 'cus_1', mode: 'payment', payment_status: 'unpaid' })),
			{ do: 'link', event: 'evt_1', user: USER, customer: 'cus_1', grant: null });
		const later = change(ev('checkout.session.async_payment_succeeded', { id: 'cs_1', client_reference_id: USER, customer: 'cus_1', mode: 'payment', payment_status: 'paid' }, { created: t + 3 * 86400 }));
		assert.equal((later as { grant: { until: string } }).grant.until, new Date((t + 3 * 86400) * 1000 + ONE_TIME_DAYS * DAY).toISOString());
		assert.equal(change(ev('checkout.session.async_payment_failed', { id: 'cs_1', client_reference_id: USER, mode: 'payment', payment_status: 'unpaid' })).do, 'ignore');
	});
	it('a checkout with no account changes nothing', () => {
		assert.equal(change(ev('checkout.session.completed', { mode: 'payment', payment_status: 'paid' })).do, 'ignore');
		assert.equal(change(ev('checkout.session.completed', { client_reference_id: 'not-a-uuid', payment_status: 'paid' })).do, 'ignore');
	});
	it('a paid invoice extends its subscription to the end of the period, with grace', () => {
		const end = Date.parse('2027-01-26T00:00:00Z') / 1000;
		assert.deepEqual(change(ev('invoice.paid', { customer: 'cus_1', subscription: 'sub_1', lines: { data: [{ period: { end: end - 100 } }, { period: { end } }] } })),
			{ do: 'extend', event: 'evt_1', customer: 'cus_1', source: 'sub_1', until: new Date(end * 1000 + GRACE_DAYS * DAY).toISOString() });
		assert.equal(change(ev('invoice.paid', { customer: 'cus_1', lines: { data: [{ period: { end } }] } })).do, 'ignore', 'an invoice with no subscription');
	});
	it('a cancelled subscription ends when it ended, or when the event was made', () => {
		const at = Date.parse('2027-02-01T00:00:00Z') / 1000;
		assert.deepEqual(change(ev('customer.subscription.deleted', { id: 'sub_1', customer: { id: 'cus_1' }, ended_at: at })), { do: 'end', event: 'evt_1', customer: 'cus_1', source: 'sub_1', at: new Date(at * 1000).toISOString() });
		assert.equal((change(ev('customer.subscription.deleted', { id: 'sub_1', customer: 'cus_1' })) as { at: string }).at, new Date(t * 1000).toISOString());
	});
	it('finds an invoice’s subscription in old and new API layouts', () => {
		const line = (more: object) => ({ period: { end: 2e9 }, ...more });
		const sub = (o: object) => (change(ev('invoice.paid', { customer: 'cus_1', lines: { data: [line({})] }, ...o })) as { source: string }).source;
		assert.equal(sub({ subscription: 'sub_a' }), 'sub_a');
		assert.equal(sub({ parent: { subscription_details: { subscription: 'sub_b' } } }), 'sub_b');
		assert.equal(sub({ lines: { data: [line({ parent: { subscription_item_details: { subscription: 'sub_c' } } })] } }), 'sub_c');
	});
	it('live-mode events are refused until going live is decided, and others are ignored', () => {
		assert.equal(change(ev('invoice.paid', { customer: 'cus_1', subscription: 's', lines: { data: [{ period: { end: 2e9 } }] } }, { livemode: true })).do, 'ignore');
		assert.equal(change(ev('charge.refunded', {})).do, 'ignore');
		assert.equal(change(null).do, 'ignore');
	});
});

describe('sequences of webhook events', () => {
	const t0 = Date.parse('2026-12-26T00:00:00Z');
	const s = (days: number) => Math.floor((t0 + days * DAY) / 1000);
	let n = 0;
	const ev = (type: string, object: object, day = 0) => ({ id: `evt_${++n}`, type, created: s(day), livemode: false, data: { object } });
	const checkout = ev('checkout.session.completed', { client_reference_id: USER, customer: 'cus_1', subscription: 'sub_1', mode: 'subscription', payment_status: 'paid' });
	const oneTime = (id: string, day: number) => ev('checkout.session.completed', { id, created: s(day), client_reference_id: USER, customer: 'cus_1', mode: 'payment', payment_status: 'paid' }, day);
	const paid = (sub: string, endDays: number, day = 0) => ev('invoice.paid', { customer: 'cus_1', subscription: sub, lines: { data: [{ period: { end: s(endDays) } }] } }, day);
	const cancelled = (sub: string, atDays: number) => ev('customer.subscription.deleted', { id: sub, customer: 'cus_1', ended_at: s(atDays) }, atDays);
	const day = (d: number) => new Date(t0 + d * DAY).toISOString();
	const graced = (d: number) => new Date(s(d) * 1000 + GRACE_DAYS * DAY).toISOString();
	/** Every event handled; one Stripe would retry (an invoice before its checkout) is tried again at the end, as Stripe does. */
	const run = (events: object[]) => {
		let rows: Entitlement[] = [], wait: object[] = [];
		for (const e of events) { const r = apply(rows, change(e)); rows = r.rows; if (!r.stored) wait.push(e); }
		for (let i = 0; i < 5 && wait.length; i++) { const again = wait; wait = []; for (const e of again) { const r = apply(rows, change(e)); rows = r.rows; if (!r.stored) wait.push(e); } }
		return supporterUntil(rows.find((r) => r.user === USER));
	};

	it('subscribe, renew, cancel', () => {
		assert.equal(run([checkout, paid('sub_1', 30), paid('sub_1', 60), cancelled('sub_1', 45)]), day(45));
	});
	it('a one-time grant handled again, days later, keeps its first date', () => {
		const once = oneTime('cs_1', 1);
		assert.equal(run([once, once]), day(1 + ONE_TIME_DAYS));
		assert.equal(run([once]), run([once, once, once]));
	});
	it('cancelling a subscription doesn’t shorten a one-time grant made while it ran', () => {
		assert.equal(run([checkout, paid('sub_1', 30), oneTime('cs_1', 1), cancelled('sub_1', 10)]), day(1 + ONE_TIME_DAYS));
	});
	it('an old paid invoice delivered again after the subscription ended can’t extend it', () => {
		assert.equal(run([checkout, paid('sub_1', 30), cancelled('sub_1', 10), paid('sub_1', 30, 12)]), day(10));
	});
	it('an old subscription’s late cancellation does not end a newer one', () => {
		assert.equal(run([checkout, paid('sub_1', 30), cancelled('sub_1', 20), paid('sub_2', 120), cancelled('sub_1', 20)]), graced(120));
	});
	it('a cancellation that arrives before the invoice still caps it', () => {
		assert.equal(run([checkout, cancelled('sub_1', 10), paid('sub_1', 30)]), day(10));
	});
	it('a cancellation never extends', () => {
		assert.equal(run([checkout, paid('sub_1', 30), cancelled('sub_1', 90)]), graced(30));
	});
	it('an invoice before its checkout is refused, so Stripe retries it', () => {
		assert.equal(apply([], change(paid('sub_1', 30))).stored, false);
		assert.equal(run([paid('sub_1', 30), checkout]), graced(30));
	});
	it('a subscription paid by a bank debit: the unpaid checkout links the customer, so its invoice counts', () => {
		const unpaid = ev('checkout.session.completed', { client_reference_id: USER, customer: 'cus_1', subscription: 'sub_1', mode: 'subscription', payment_status: 'unpaid' });
		assert.equal(run([unpaid, paid('sub_1', 30, 3)]), graced(30));
		assert.equal(run([paid('sub_1', 30, 3), unpaid]), graced(30));
	});
	it('a one-time payment that clears later counts from when it cleared, and one that fails grants nothing', () => {
		const pending = ev('checkout.session.completed', { id: 'cs_9', client_reference_id: USER, customer: 'cus_1', mode: 'payment', payment_status: 'unpaid' });
		const cleared = ev('checkout.session.async_payment_succeeded', { id: 'cs_9', client_reference_id: USER, customer: 'cus_1', mode: 'payment', payment_status: 'paid' }, 3);
		const failed = ev('checkout.session.async_payment_failed', { id: 'cs_9', client_reference_id: USER, customer: 'cus_1', mode: 'payment', payment_status: 'unpaid' }, 3);
		assert.equal(run([pending, cleared]), day(3 + ONE_TIME_DAYS));
		assert.equal(run([pending, failed]), null);
	});
	for (const order of ['first checkout first', 'second checkout first']) it(`two checkouts that made two customers, ${order}: both subscriptions keep counting`, () => {
		const A = ev('checkout.session.completed', { client_reference_id: USER, customer: 'cus_A', subscription: 'sub_A', mode: 'subscription', payment_status: 'paid' });
		const B = ev('checkout.session.completed', { client_reference_id: USER, customer: 'cus_B', subscription: 'sub_B', mode: 'subscription', payment_status: 'paid' }, 1);
		const paidA = ev('invoice.paid', { customer: 'cus_A', subscription: 'sub_A', lines: { data: [{ period: { end: s(60) } }] } }, 30);
		const paidB = ev('invoice.paid', { customer: 'cus_B', subscription: 'sub_B', lines: { data: [{ period: { end: s(31) } }] } }, 1);
		const cancelB = ev('customer.subscription.deleted', { id: 'sub_B', customer: 'cus_B', ended_at: s(5) }, 5);
		const links = order === 'first checkout first' ? [A, B] : [B, A];
		assert.equal(run([...links, paidA, paidB, cancelB]), graced(60));
		assert.equal(run([...links, paidB, cancelB]), day(5), 'sub_B’s cancellation is not stranded either');
	});
	it('a customer already linked to one account is not moved to another', () => {
		const other = '9a9a9a9a-1111-4222-8333-944445555666';
		const mine = ev('checkout.session.completed', { client_reference_id: USER, customer: 'cus_1', subscription: 'sub_1', mode: 'subscription', payment_status: 'paid' });
		const theirs = ev('checkout.session.completed', { client_reference_id: other, customer: 'cus_1', subscription: 'sub_9', mode: 'subscription', payment_status: 'paid' });
		let rows: Entitlement[] = [];
		for (const e of [mine, theirs]) rows = apply(rows, change(e)).rows;
		assert.deepEqual(rows.map((r) => [r.user, r.customers]), [[USER, ['cus_1']], [other, []]]);
	});
	it('the same events give the same result in every order, with every event repeated', () => {
		const events = [checkout, paid('sub_1', 30), paid('sub_1', 60), cancelled('sub_1', 45), oneTime('cs_1', 2), paid('sub_2', 400), cancelled('sub_2', 380)];
		const expected = run(events);
		assert.equal(expected, day(380), 'sub_2 ran to day 380, past the one-time grant’s day 367');
		const orders = (xs: object[]): object[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => orders([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest])));
		let count = 0;
		for (const order of orders(events)) { assert.equal(run([...order, ...order.slice(0, 3)]), expected); count++; }
		assert.equal(count, 5040);
	});
	it('…and so do two customers and a payment that clears later, in every order', () => {
		const events = [
			ev('checkout.session.completed', { id: 'cs_7', client_reference_id: USER, customer: 'cus_1', mode: 'payment', payment_status: 'unpaid' }),
			ev('checkout.session.async_payment_succeeded', { id: 'cs_7', client_reference_id: USER, customer: 'cus_1', mode: 'payment', payment_status: 'paid' }, 4),
			checkout, paid('sub_1', 60), cancelled('sub_1', 45),
			ev('checkout.session.completed', { client_reference_id: USER, customer: 'cus_B', subscription: 'sub_B', mode: 'subscription', payment_status: 'paid' }, 50),
			ev('invoice.paid', { customer: 'cus_B', subscription: 'sub_B', lines: { data: [{ period: { end: s(400) } }] } }, 50)
		];
		const expected = run(events);
		assert.equal(expected, graced(400));
		const orders = (xs: object[]): object[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => orders([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest])));
		for (const order of orders(events)) assert.equal(run([...order, ...order.slice(0, 3)]), expected);
		// without sub_B the one-time payment, cleared on day 4, is the latest
		const without = events.slice(0, 5);
		for (const order of orders(without)) assert.equal(run(order), day(4 + ONE_TIME_DAYS));
	});
});

describe('entitlement through a back-end', () => {
	it('the page reads what the webhook wrote, for the signed-in reader only', async () => {
		const s = new MemoryServer(), a = new MemoryBackend(s), b = new MemoryBackend(s);
		await a.sendLink('a@example.com'); await b.sendLink('b@example.com');
		s.supporters.set(MemoryBackend.idFor('a@example.com'), '2027-12-26T00:00:00.000Z');
		assert.deepEqual(await a.entitlement(), { supporterUntil: '2027-12-26T00:00:00.000Z' });
		assert.deepEqual(await b.entitlement(), { supporterUntil: null });
		await a.signOut();
		await assert.rejects(a.entitlement(), { kind: 'signed-out' });
	});
});
