import assert from 'node:assert/strict';
/* The supporter checkout and the Stripe webhook's rules, in test mode. No network, no keys.
   Run with:  node --test tests/support.test.ts   (or npm test) */
import { describe, it } from 'node:test';
import { apply, change, signForTest, verifySignature, GRACE_DAYS, ONE_TIME_DAYS, type Entitlement } from '../backend/supabase/functions/_shared/stripe.ts';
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
	const now = Date.parse('2026-12-26T00:00:00Z');
	const ev = (type: string, object: object, livemode = false) => ({ type, livemode, data: { object } });
	it('a completed subscription checkout links the account to the customer', () => {
		assert.deepEqual(change(ev('checkout.session.completed', { client_reference_id: USER, customer: 'cus_1', mode: 'subscription', payment_status: 'paid' }), { now }),
			{ do: 'link', user: USER, customer: 'cus_1', until: null });
	});
	it('a one-time payment makes a supporter for a year', () => {
		const c = change(ev('checkout.session.completed', { client_reference_id: USER, customer: null, mode: 'payment', payment_status: 'paid' }), { now });
		assert.deepEqual(c, { do: 'link', user: USER, customer: null, until: new Date(now + ONE_TIME_DAYS * DAY).toISOString() });
	});
	it('a checkout with no account, or not paid, changes nothing', () => {
		assert.equal(change(ev('checkout.session.completed', { mode: 'payment', payment_status: 'paid' })).do, 'ignore');
		assert.equal(change(ev('checkout.session.completed', { client_reference_id: 'not-a-uuid', payment_status: 'paid' })).do, 'ignore');
		assert.equal(change(ev('checkout.session.completed', { client_reference_id: USER, payment_status: 'unpaid' })).do, 'ignore');
	});
	it('a paid invoice extends to the end of its period, with grace', () => {
		const end = Date.parse('2027-01-26T00:00:00Z') / 1000;
		assert.deepEqual(change(ev('invoice.paid', { customer: 'cus_1', lines: { data: [{ period: { end: end - 100 } }, { period: { end } }] } })),
			{ do: 'extend', customer: 'cus_1', until: new Date(end * 1000 + GRACE_DAYS * DAY).toISOString(), subscription: null });
	});
	it('a cancelled subscription ends when it ended', () => {
		const at = Date.parse('2027-02-01T00:00:00Z') / 1000;
		assert.deepEqual(change(ev('customer.subscription.deleted', { id: 'sub_1', customer: { id: 'cus_1' }, ended_at: at })), { do: 'end', customer: 'cus_1', at: new Date(at * 1000).toISOString(), subscription: 'sub_1' });
	});
	it('finds an invoice’s subscription in old and new API layouts', () => {
		const line = (more: object) => ({ period: { end: 2e9 }, ...more });
		const sub = (o: object) => (change(ev('invoice.paid', { customer: 'cus_1', lines: { data: [line({})] }, ...o })) as { subscription: string | null }).subscription;
		assert.equal(sub({ subscription: 'sub_a' }), 'sub_a');
		assert.equal(sub({ parent: { subscription_details: { subscription: 'sub_b' } } }), 'sub_b');
		assert.equal(sub({ lines: { data: [line({ parent: { subscription_item_details: { subscription: 'sub_c' } } })] } }), 'sub_c');
	});
	it('live-mode events are refused until going live is decided, and others are ignored', () => {
		assert.equal(change(ev('invoice.paid', { customer: 'cus_1', lines: { data: [{ period: { end: 2e9 } }] } }, true)).do, 'ignore');
		assert.equal(change(ev('charge.refunded', {})).do, 'ignore');
		assert.equal(change(null).do, 'ignore');
	});
});

describe('sequences of webhook events', () => {
	const t0 = Date.parse('2026-12-26T00:00:00Z');
	const s = (days: number) => Math.floor((t0 + days * DAY) / 1000);
	const ev = (type: string, object: object) => ({ type, livemode: false, data: { object } });
	const run = (events: object[], start: Entitlement[] = []) => {
		let rows = start, stored = true;
		for (const e of events) ({ rows, stored } = apply(rows, change(e, { now: t0 })));
		return { row: rows.find((r) => r.user === USER), stored };
	};
	const checkout = ev('checkout.session.completed', { client_reference_id: USER, customer: 'cus_1', mode: 'subscription', payment_status: 'paid' });
	const paid = (sub: string, endDays: number) => ev('invoice.paid', { customer: 'cus_1', subscription: sub, lines: { data: [{ period: { end: s(endDays) } }] } });
	const cancelled = (sub: string, atDays: number) => ev('customer.subscription.deleted', { id: sub, customer: 'cus_1', ended_at: s(atDays) });
	const until = (days: number) => new Date(s(days) * 1000 + GRACE_DAYS * DAY).toISOString();

	it('subscribe, renew, cancel', () => {
		const { row } = run([checkout, paid('sub_1', 30), paid('sub_1', 60), cancelled('sub_1', 45)]);
		assert.equal(row!.until, new Date(s(45) * 1000).toISOString());
	});
	it('an old subscription’s late cancellation does not end a newer one', () => {
		// sub_1 cancelled, the reader subscribes again (sub_2), then Stripe delivers sub_1's cancellation again, late
		const { row } = run([checkout, paid('sub_1', 30), cancelled('sub_1', 20), paid('sub_2', 120), cancelled('sub_1', 20)]);
		assert.equal(row!.subscription, 'sub_2');
		assert.equal(row!.until, until(120));
	});
	it('an old invoice delivered late does not change which subscription is paying', () => {
		const { row } = run([checkout, paid('sub_2', 120), paid('sub_1', 30), cancelled('sub_1', 20)]);
		assert.equal(row!.subscription, 'sub_2');
		assert.equal(row!.until, until(120));
	});
	it('repeated events change nothing more', () => {
		const once = run([checkout, paid('sub_1', 30)]).row;
		const twice = run([checkout, paid('sub_1', 30), checkout, paid('sub_1', 30)]).row;
		assert.deepEqual(twice, once);
	});
	it('an invoice before its checkout is refused, so Stripe retries it', () => {
		assert.equal(run([paid('sub_1', 30)]).stored, false);
		const { row } = run([paid('sub_1', 30), checkout, paid('sub_1', 30)]);
		assert.equal(row!.until, until(30));
	});
	it('a cancellation never extends', () => {
		const { row } = run([checkout, paid('sub_1', 30), cancelled('sub_1', 90)]);
		assert.equal(row!.until, until(30));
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
