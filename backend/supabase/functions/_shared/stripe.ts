/* What a Stripe webhook means for a reader's supporter status, with no network and no database
   in it, so the same code runs in the Supabase edge function and in the tests (node --test).

   The flow (docs/backend/SUPPORT.md):
   1. The page sends a signed-in reader to a Stripe Payment Link with client_reference_id set
      to their account id. No server is needed to start a payment.
   2. Stripe calls the webhook. It checks Stripe's signature, then records a grant per payment:
      - checkout.session.completed: links the account to that checkout's Stripe customer (a
        reader can have several), paid or not. If it is paid, a one-time payment is a grant of
        ONE_TIME_DAYS from the time of the event that says it was paid, so handling the same
        event again, however late, gives the same date.
      - checkout.session.async_payment_succeeded: a payment that cleared later (a bank debit,
        for one): the one-time grant starts then. A failed one grants nothing.
      - invoice.paid: the subscription's grant runs to the end of the paid period, plus a few
        days' grace so a late renewal doesn't drop sync. An invoice is credited to the reader
        whose checkout started that subscription, found by the subscription's id, never by the
        customer: one Stripe customer could in principle pay for more than one reader.
      - customer.subscription.deleted: that subscription's grant ends when it ended. Nothing
        delivered later for it can carry it past that, and other grants are untouched.
   3. The reader is a supporter until the latest end of their grants, which is what the page
      reads as `entitlements.supporter_until`.

   Stripe can deliver an event more than once, late, and in any order. Each grant changes only
   by taking the later paid date or the earlier end, so the same events give the same result
   in any order and any number of times (the tests run every order). The webhook also skips an
   event id it has already stored. */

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

export type Grant = { source: string; kind: 'subscription' | 'one_time' | 'legacy'; until: string | null; ended: string | null };
export type Change =
	| { do: 'link'; event: string | null; user: string; customer: string | null; grant: Grant | null }
	| { do: 'extend'; event: string | null; customer: string; source: string; until: string }
	| { do: 'end'; event: string | null; customer: string; source: string; at: string }
	| { do: 'ignore'; why: string };

const iso = (ms: number) => new Date(ms).toISOString();
const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
const id = (v: unknown) => str(v) ?? str((v as { id?: unknown } | null)?.id);
const secs = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null);
/** An invoice's subscription: at the top in older API versions, under `parent` or on its lines in newer ones. */
function subscriptionOf(o: any): string | null {
	return id(o.subscription) ?? id(o.parent?.subscription_details?.subscription)
		?? (o.lines?.data ?? []).map((l: any) => id(l?.subscription) ?? id(l?.parent?.subscription_item_details?.subscription)).find(Boolean) ?? null;
}

/** What an event asks to change. Every date comes from the event itself, never from when it is
 *  handled. Only test-mode events are accepted until going live is decided. */
export function change(event: any, opts: { live?: boolean } = {}): Change {
	if (!event || typeof event !== 'object' || typeof event.type !== 'string') return { do: 'ignore', why: 'not an event' };
	if (event.livemode && !opts.live) return { do: 'ignore', why: 'live-mode event while only test mode is accepted' };
	const o = event.data?.object ?? {}, ev = str(event.id);
	switch (event.type) {
		case 'checkout.session.completed':
		case 'checkout.session.async_payment_succeeded': {
			const user = str(o.client_reference_id);
			if (!user || !UUID.test(user)) return { do: 'ignore', why: 'no account on the checkout' };
			const paid = o.payment_status === 'paid' || o.payment_status === 'no_payment_required';
			if (o.mode === 'payment') {
				// dated from when Stripe says it was paid: this event's own time, the same on every delivery
				const at = secs(event.created), source = id(o.id) ?? (ev && `event:${ev}`);
				if (!paid) return { do: 'link', event: ev, user, customer: id(o.customer), grant: null };
				if (!at || !source) return { do: 'ignore', why: 'a one-time payment with no time or id' };
				return { do: 'link', event: ev, user, customer: id(o.customer), grant: { source, kind: 'one_time', until: iso(at * 1000 + ONE_TIME_DAYS * DAY), ended: null } };
			}
			// a subscription's paid period comes with invoice.paid
			const sub = id(o.subscription);
			return { do: 'link', event: ev, user, customer: id(o.customer), grant: sub ? { source: sub, kind: 'subscription', until: null, ended: null } : null };
		}
		case 'invoice.paid': {
			const customer = id(o.customer), source = subscriptionOf(o);
			const ends = (o.lines?.data ?? []).map((l: any) => secs(l?.period?.end)).filter((n: number | null): n is number => n !== null);
			if (!customer || !ends.length) return { do: 'ignore', why: 'no customer or period' };
			if (!source) return { do: 'ignore', why: 'not a subscription invoice: a one-time payment counts from its checkout' };
			return { do: 'extend', event: ev, customer, source, until: iso(Math.max(...ends) * 1000 + GRACE_DAYS * DAY) };
		}
		case 'customer.subscription.deleted': {
			const customer = id(o.customer), source = id(o.id);
			const at = secs(o.ended_at) ?? secs(o.canceled_at) ?? secs(event.created);
			if (!customer || !source || !at) return { do: 'ignore', why: 'no customer, subscription or time' };
			return { do: 'end', event: ev, customer, source, at: iso(at * 1000) };
		}
		default:
			return { do: 'ignore', why: `not handled: ${event.type}` };
	}
}

/** One reader: every Stripe customer their checkouts made, and a grant per payment. */
export type Entitlement = { user: string; customers: string[]; grants: Grant[] };

const later = (a: string | null, z: string | null) => (!a ? z : !z ? a : a > z ? a : z);
const earlier = (a: string | null, z: string | null) => (!a ? z : !z ? a : a < z ? a : z);
/** A grant runs to its paid date, or to when it ended if that is sooner. */
export const grantEnd = (g: Grant) => (g.ended && g.until ? earlier(g.until, g.ended) : g.ended ? null : g.until);
/** Until when the reader is a supporter: the latest end of any grant. */
export const supporterUntil = (r: Entitlement | undefined) => (r ? r.grants.map(grantEnd).reduce(later, null) : null);

/**
 * Where a change can't be credited to one reader without guessing, it is credited to nobody
 * and returned as `conflict`, which the database keeps for review (stripe_conflicts):
 * - a checkout names a subscription that another reader's checkout already started;
 * - a checkout's customer is already linked to another reader (noted only: nothing is routed
 *   by customer, so both readers still get what their own checkouts paid for).
 *
 * What the database functions in docs/backend/support.sql do with a change, written out here
 * so the tests can run whole sequences of events. `stored` is false where an invoice or a
 * cancellation names a customer no account has yet: the webhook then answers 409 and Stripe
 * tries again later. Each grant only ever takes a later paid date or an earlier end, so the
 * result is the same in any order and however often an event comes.
 */
export function apply(rows: Entitlement[], c: Change): { rows: Entitlement[]; stored: boolean; conflict?: string } {
	const next = rows.map((r) => ({ ...r, customers: [...r.customers], grants: r.grants.map((g) => ({ ...g })) }));
	const grant = (r: Entitlement, source: string, kind: Grant['kind']) => {
		let g = r.grants.find((x) => x.source === source);
		if (!g) r.grants.push((g = { source, kind, until: null, ended: null }));
		return g;
	};
	if (c.do === 'link') {
		let r = next.find((x) => x.user === c.user);
		if (!r) next.push((r = { user: c.user, customers: [], grants: [] }));
		const conflicts: string[] = [];
		const elsewhere = c.customer && next.find((x) => x !== r && x.customers.includes(c.customer!));
		if (elsewhere) conflicts.push(`customer ${c.customer} is also linked to another reader`);
		else if (c.customer && !r.customers.includes(c.customer)) r.customers.push(c.customer);
		if (c.grant) {
			if (next.some((x) => x !== r && x.grants.some((g) => g.source === c.grant!.source))) conflicts.push(`${c.grant.source} was started by another reader's checkout; credited to nobody`);
			else { const g = grant(r, c.grant.source, c.grant.kind); g.until = later(g.until, c.grant.until); g.ended = earlier(g.ended, c.grant.ended); }
		}
		return { rows: next, stored: true, ...(conflicts.length ? { conflict: conflicts.join('; ') } : {}) };
	}
	if (c.do === 'extend' || c.do === 'end') {
		// the reader whose checkout started this subscription; until that checkout arrives, Stripe retries
		const r = next.find((x) => x.grants.some((g) => g.source === c.source && g.kind === 'subscription'));
		if (!r) return { rows: next, stored: false };
		const g = grant(r, c.source, 'subscription');
		if (c.do === 'extend') g.until = later(g.until, c.until); else g.ended = earlier(g.ended, c.at);
		return { rows: next, stored: true };
	}
	return { rows: next, stored: true };
}
