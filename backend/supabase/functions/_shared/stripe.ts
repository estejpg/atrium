/* What a Stripe webhook means for a reader's supporter status, with no network and no database
   in it, so the same code runs in the Supabase edge function and in the tests (node --test).

   The flow (docs/backend/SUPPORT.md):
   1. The page sends a signed-in reader to a Stripe Payment Link with client_reference_id set
      to their account id. No server is needed to start a payment.
   2. Stripe calls the webhook. It checks Stripe's signature, then:
      - checkout.session.completed: links the account to the Stripe customer; a one-time
        payment makes the reader a supporter for ONE_TIME_DAYS.
      - invoice.paid (subscription renewals, and the first payment): supporter until the end
        of the paid period, plus a few days' grace so a late renewal doesn't drop sync.
      - customer.subscription.deleted: supporter status ends when the subscription ended, but
        only if it is the subscription that paid for the current period. Stripe can deliver
        events late and out of order, so an old subscription's cancellation must not end a
        newer one.
   3. The page reads `entitlements.supporter_until` for the signed-in account. */

export const TOLERANCE_S = 300;
export const ONE_TIME_DAYS = 365;
export const GRACE_DAYS = 3;
const DAY = 86_400_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function hmac(secret: string, text: string) {
	const enc = new TextEncoder();
	const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
	return hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}
/** Equal in time that does not depend on where they differ. */
function same(a: string, z: string) {
	if (a.length !== z.length) return false;
	let d = 0;
	for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ z.charCodeAt(i);
	return d === 0;
}

/** Stripe's `Stripe-Signature` header: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body">[,v1=…]. */
export async function verifySignature(body: string, header: string | null, secret: string, nowS = Math.floor(Date.now() / 1000)) {
	if (!header || !secret) return false;
	const parts = header.split(',').map((p) => p.split('=', 2) as [string, string]);
	const t = Number(parts.find(([k]) => k === 't')?.[1]);
	const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
	if (!Number.isInteger(t) || !sigs.length || Math.abs(nowS - t) > TOLERANCE_S) return false;
	const want = await hmac(secret, `${t}.${body}`);
	return sigs.some((s) => same(s, want));
}

/** For tests and local runs: the header Stripe would send for this body. */
export async function signForTest(body: string, secret: string, t = Math.floor(Date.now() / 1000)) {
	return `t=${t},v1=${await hmac(secret, `${t}.${body}`)}`;
}

export type Change =
	| { do: 'link'; user: string; customer: string | null; until: string | null }
	| { do: 'extend'; customer: string; until: string; subscription: string | null }
	| { do: 'end'; customer: string; at: string; subscription: string | null }
	| { do: 'ignore'; why: string };

const iso = (ms: number) => new Date(ms).toISOString();
const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
const id = (v: unknown) => str(v) ?? str((v as { id?: unknown } | null)?.id);
/** An invoice's subscription: at the top in older API versions, under `parent` or on its lines in newer ones. */
function subscriptionOf(o: any): string | null {
	return id(o.subscription) ?? id(o.parent?.subscription_details?.subscription)
		?? (o.lines?.data ?? []).map((l: any) => id(l?.subscription) ?? id(l?.parent?.subscription_item_details?.subscription)).find(Boolean) ?? null;
}

/** What an event asks to change. Only test-mode events are accepted until going live is decided. */
export function change(event: any, opts: { live?: boolean; now?: number } = {}): Change {
	const now = opts.now ?? Date.now();
	if (!event || typeof event !== 'object' || typeof event.type !== 'string') return { do: 'ignore', why: 'not an event' };
	if (event.livemode && !opts.live) return { do: 'ignore', why: 'live-mode event while only test mode is accepted' };
	const o = event.data?.object ?? {};
	switch (event.type) {
		case 'checkout.session.completed': {
			const user = str(o.client_reference_id);
			if (!user || !UUID.test(user)) return { do: 'ignore', why: 'no account on the checkout' };
			if (o.payment_status !== 'paid' && o.payment_status !== 'no_payment_required') return { do: 'ignore', why: 'not paid yet' };
			// a subscription's period comes with invoice.paid; a one-time payment counts for a year
			const until = o.mode === 'payment' ? iso(now + ONE_TIME_DAYS * DAY) : null;
			return { do: 'link', user, customer: id(o.customer), until };
		}
		case 'invoice.paid': {
			const customer = id(o.customer);
			const ends = (o.lines?.data ?? []).map((l: any) => Number(l?.period?.end)).filter((n: number) => Number.isFinite(n) && n > 0);
			if (!customer || !ends.length) return { do: 'ignore', why: 'no customer or period' };
			return { do: 'extend', customer, until: iso(Math.max(...ends) * 1000 + GRACE_DAYS * DAY), subscription: subscriptionOf(o) };
		}
		case 'customer.subscription.deleted': {
			const customer = id(o.customer);
			if (!customer) return { do: 'ignore', why: 'no customer' };
			const at = Number(o.ended_at ?? o.canceled_at);
			return { do: 'end', customer, at: iso(Number.isFinite(at) && at > 0 ? at * 1000 : now), subscription: id(o.id) };
		}
		default:
			return { do: 'ignore', why: `not handled: ${event.type}` };
	}
}

/** One reader's row in `entitlements`. */
export type Entitlement = { user: string; customer: string | null; subscription: string | null; until: string | null };

/**
 * What the three database functions in docs/backend/support.sql do with a change, written out
 * here so the tests can run whole sequences of events, late and repeated ones included.
 * Returns the rows after the change, and false where an invoice names a customer no account has
 * yet (the webhook then answers 409 and Stripe tries again later).
 */
export function apply(rows: Entitlement[], c: Change): { rows: Entitlement[]; stored: boolean } {
	const later = (a: string | null, z: string | null) => (!a ? z : !z ? a : a > z ? a : z);
	const next = rows.map((r) => ({ ...r }));
	if (c.do === 'link') {
		const r = next.find((x) => x.user === c.user);
		if (r) { r.customer = c.customer ?? r.customer; r.until = later(r.until, c.until); }
		else next.push({ user: c.user, customer: c.customer, subscription: null, until: c.until });
		return { rows: next, stored: true };
	}
	if (c.do === 'extend') {
		const r = next.find((x) => x.customer === c.customer);
		if (!r) return { rows: next, stored: false };
		// a renewal that moves the date on names the subscription now paying; a late, older invoice changes nothing
		if (!r.until || c.until >= r.until) r.subscription = c.subscription ?? r.subscription;
		r.until = later(r.until, c.until);
		return { rows: next, stored: true };
	}
	if (c.do === 'end') {
		const r = next.find((x) => x.customer === c.customer);
		if (r && (!r.subscription || !c.subscription || r.subscription === c.subscription) && r.until && c.at < r.until) r.until = c.at;
		return { rows: next, stored: true };
	}
	return { rows: next, stored: true };
}
