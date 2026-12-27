/* Supabase edge function: Stripe's webhook. A STUB: written and reviewed, never deployed.
   Deploy only after Esteban's yes, with:
     supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_…   (from the test-mode webhook endpoint)
     supabase functions deploy stripe-webhook --no-verify-jwt
   Stripe signs each call; the function refuses anything without a valid signature, and
   accepts only test-mode events until ACCEPT_LIVE is set. See docs/backend/SUPPORT.md. */
import { createClient } from 'npm:@supabase/supabase-js@2';
import { change, verifySignature } from '../_shared/stripe.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '';
const live = Deno.env.get('ACCEPT_LIVE') === 'yes';

Deno.serve(async (req) => {
	if (req.method !== 'POST') return new Response('POST only', { status: 405 });
	const body = await req.text();
	if (!(await verifySignature(body, req.headers.get('stripe-signature'), secret))) return new Response('bad signature', { status: 400 });
	let event: unknown;
	try { event = JSON.parse(body); } catch { return new Response('not JSON', { status: 400 }); }
	const c = change(event, { live });
	if (c.do === 'ignore') return Response.json({ ok: true, did: 'ignore', why: c.why });
	// each function skips an event id it has already stored, and stores the id only with its change
	let error = null, stored: unknown = true;
	if (c.do === 'link') ({ error } = await db.rpc('entitlement_link', { p_event: c.event, p_user: c.user, p_customer: c.customer, p_source: c.grant?.source ?? null, p_kind: c.grant?.kind ?? null, p_until: c.grant?.until ?? null }));
	else if (c.do === 'extend') ({ data: stored, error } = await db.rpc('entitlement_extend', { p_event: c.event, p_customer: c.customer, p_source: c.source, p_until: c.until }));
	else ({ data: stored, error } = await db.rpc('entitlement_end', { p_event: c.event, p_customer: c.customer, p_source: c.source, p_at: c.at }));
	// an invoice or a cancellation can arrive before the checkout that links the customer: let Stripe retry
	if (!error && stored === false) return new Response('customer not linked yet', { status: 409 });
	if (error) return new Response('could not store', { status: 500 });
	return Response.json({ ok: true, did: c.do });
});
