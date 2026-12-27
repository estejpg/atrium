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
	const c = change(JSON.parse(body), { live });
	let error = null;
	if (c.do === 'link') ({ error } = await db.rpc('entitlement_link', { p_user: c.user, p_customer: c.customer, p_until: c.until }));
	else if (c.do === 'extend') {
		const { data, error: e } = await db.rpc('entitlement_extend', { p_customer: c.customer, p_until: c.until, p_subscription: c.subscription });
		error = e;
		// the invoice can arrive before the checkout that links the customer: let Stripe retry later
		if (!e && data === false) return new Response('customer not linked yet', { status: 409 });
	} else if (c.do === 'end') ({ error } = await db.rpc('entitlement_end', { p_customer: c.customer, p_at: c.at, p_subscription: c.subscription }));
	if (error) return new Response('could not store', { status: 500 });
	return Response.json({ ok: true, did: c.do });
});
