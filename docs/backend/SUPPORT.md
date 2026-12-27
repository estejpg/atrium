# Supporters: Stripe checkout in test mode

*Built and tested in test mode, switched off. No Stripe account, product, key or webhook was created, and the webhook function has never been deployed. No real money can move through this code: it accepts only test-mode links and test-mode events.*

This is step 3 of the order of work in the back-end design (`docs/backend/ARCHITECTURE.md`, pull request #7), on top of accounts and sync (pull request #15).

## How a reader becomes a supporter

1. On the notes page, a signed-in reader presses **Become a supporter**. It opens a Stripe **Payment Link** with `client_reference_id` set to their account id and their email filled in. Starting a payment needs no server, and Atrium never sees a card.
2. Stripe takes the payment and sends the reader back to `/notes?supported=1`, which thanks them and checks their status a few seconds later.
3. Stripe calls the webhook (`backend/supabase/functions/stripe-webhook`). It refuses any call without Stripe's signature, skips an event id it has already stored, then records one **grant** per payment:

| Event | What changes |
| --- | --- |
| `checkout.session.completed` | Links the account to that checkout's Stripe customer, paid or not. A reader can have several customers, because a Payment Link can make a new one for each checkout. If it is paid, a one-time payment is a grant of 365 days from this event's time (when Stripe says it was paid), so handling it again, however late, gives the same date. A subscription checkout names its subscription. |
| `checkout.session.async_payment_succeeded` | A payment that cleared later, such as a bank debit: the one-time grant starts then. `…_async_payment_failed` grants nothing. |
| `invoice.paid` | That subscription's grant runs to the end of the paid period, plus 3 days' grace for a late renewal. It is credited to the reader whose checkout started the subscription, found by the subscription's id, never by the customer. If no checkout has started it yet, it answers 409 so Stripe retries later, and the database notes it once. |
| `customer.subscription.deleted` | That subscription's grant ends when the subscription ended. Nothing delivered later for it, such as an old invoice sent again, can carry it past that, and other grants (a one-time payment, a newer subscription) are untouched. |
| anything else, or any live-mode event | Ignored. |

The reader is a supporter until the latest end of their grants.

**Event order.** Stripe can deliver an event more than once, late (it retries for up to three days), and in any order. Each grant only ever takes a later paid date or an earlier end, and every date comes from the event, never from when it is handled. So the same events give the same result in any order and any number of times: the tests run all 40,320 orders of eight events, each with repeats. Skipping a stored event id is a second guard, not the one the result depends on.

**Policy this assumes, still open for the maintainer:** a one-time payment counts for 365 days from when Stripe says it was paid (the other choice would be from when the checkout began, which for a bank debit can be days earlier); a subscription counts to the end of each paid period plus 3 days; a cancellation ends only that subscription, at the time Stripe says it ended; refunds and disputes change nothing yet.

**When it can't tell whose a payment is.** Nothing is credited by Stripe customer, so a customer that somehow appears on two readers' checkouts can't move one reader's payments to the other (tested in every order, synthetically: this hasn't been seen in real Stripe). It is noted in `stripe_conflicts`. A subscription named by a second reader's checkout is credited to nobody and noted. A subscription that no Atrium checkout started (one made in the Stripe dashboard, for one) is never credited: Stripe retries for up to three days, and the database notes it once. Who should get those, and whether to fall back to the customer, are decisions.

**In the database.** Each function first locks the reader's `entitlements` row, so two events for one reader run one after the other: without it, two invoices handled at the same moment could each recompute the date without the other's grant, and the second would overwrite the first (reproduced locally). A customer stays with the first account it was linked to. Running `support.sql` over the first draft keeps any date already given, as a `legacy` grant, and moves the old single customer into `stripe_customers`.

**How the SQL was checked:** `tests/sql/support.sh` runs it on a throwaway local Postgres 16 with stand-ins for Supabase's roles and `auth` schema. It has not run on Supabase itself, through PostgREST, or with Supabase's own default grants.

4. The page reads `entitlements.supporter_until` for the signed-in account and shows the date. Readers can only read their own row; only the webhook (with the service key) writes it.

Cancelling and changing a card happen in Stripe's customer portal, so Atrium needs no screens for them. Linking the portal is a small follow-up once a Stripe account exists.

## The switch

| Variable | Value |
| --- | --- |
| `VITE_ATRIUM_SUPPORT` | `test` to show the box; unset (default) hides it and its code is never downloaded |
| `VITE_STRIPE_SUPPORTER_LINK` | a test-mode Payment Link, `https://buy.stripe.com/test_…`. A live link keeps the box off. |

There is no live mode. Going live means changing `flags.ts` and setting `ACCEPT_LIVE=yes` on the webhook, and needs the maintainer's yes.

To try the screens with no Stripe or server at all: `VITE_ATRIUM_SYNC=memory VITE_ATRIUM_SUPPORT=test VITE_STRIPE_SUPPORTER_LINK=https://buy.stripe.com/test_x npm run dev`, sign in on `/notes` with any address, and press **Pretend the payment went through**.

## Files

| File | Does |
| --- | --- |
| `src/lib/support/checkout.ts` | Builds the Payment Link address; reads a supporter date. |
| `src/lib/ui/SupportPanel.svelte` | The box on the notes page. |
| `backend/supabase/functions/_shared/stripe.ts` | Signature check (HMAC-SHA256, 5-minute tolerance, constant-time compare) and what each event changes. No network, so it runs in the tests. |
| `backend/supabase/functions/stripe-webhook/index.ts` | The edge function: a stub that wires the above to three database functions. Not deployed. |
| `docs/backend/support.sql` | `entitlements`, one grant per payment, the event ids already handled, and the functions the webhook calls. |
| `tests/support.test.ts` | The switch, the link, signatures (wrong, old, changed body, several), every event, sequences of events run through `apply()` (the same rules as the SQL: renewals, cancellation, a late cancellation after resubscribing, a late old invoice, repeats, an invoice before its checkout), and reading status through a back-end. |
| `tests/support-on.js` | In a browser (the `switched-on` CI job): the box, the test-mode notice, the link with and without an account, the date after a pretend payment, and a lapsed date no longer counting. |

## Steps to try it in Stripe's test mode (for the maintainer)

1. In a Stripe account, in **test mode**: create a product "Atrium supporter" with a yearly or monthly price, and a Payment Link for it. Set its confirmation page to `https://<site>/notes?supported=1`.
2. Run `sync.sql` and `support.sql` in the Supabase project (see SYNC.md).
3. Add a test-mode webhook endpoint pointing at the function's address, for the events above (`checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `invoice.paid`, `customer.subscription.deleted`). Then `supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_…` and `supabase functions deploy stripe-webhook --no-verify-jwt`.
4. Build a preview with the sync and support variables, sign in, pay with card 4242 4242 4242 4242, and check that the date appears.

## Decisions for the maintainer

- **Stripe account**: yours, or a merchant of record (Paddle, Lemon Squeezy) that handles sales tax and VAT for you. This code fits Stripe; a merchant of record would need its own webhook rules.
- **What supporters pay and get**: price, monthly or yearly, a one-time option, and whether sync is for supporters only or for everyone.
- **Taxes and refunds**: Stripe Tax or not, and a refund policy, which the terms of use (pull request #6) must state before going live.
- **Donations without an account**: the box works signed out too (no account is linked). Whether to keep a separate plain donation link (GitHub Sponsors or Ko-fi, as #7 suggests) is open.
