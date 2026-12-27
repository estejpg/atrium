-- Supporter status for Supabase (Postgres). Not applied anywhere: no project exists yet.
-- The same `entitlements` table as the draft in docs/backend/schema.sql (pull request #7), plus the
-- three functions the Stripe webhook calls with the service key. Readers can only read their own row.

create table if not exists public.entitlements (
  user_id uuid primary key references auth.users on delete cascade,
  supporter_until timestamptz,
  stripe_customer text unique,
  stripe_subscription text,          -- the subscription that paid for the current period
  updated_at timestamptz not null default now()
);
alter table public.entitlements add column if not exists stripe_subscription text;
alter table public.entitlements enable row level security;
drop policy if exists "read own entitlement" on public.entitlements;
create policy "read own entitlement" on public.entitlements for select using (user_id = auth.uid());

-- checkout.session.completed: tie the account to the Stripe customer; a one-time payment sets a date.
create or replace function public.entitlement_link(p_user uuid, p_customer text, p_until timestamptz)
returns void language sql security definer set search_path = public as $$
  insert into public.entitlements (user_id, stripe_customer, supporter_until)
  values (p_user, p_customer, p_until)
  on conflict (user_id) do update
    set stripe_customer = coalesce(excluded.stripe_customer, entitlements.stripe_customer),
        supporter_until = greatest(entitlements.supporter_until, excluded.supporter_until),
        updated_at = now();
$$;

-- invoice.paid: extend to the end of the paid period. False if no account has this customer yet.
-- An invoice that moves the date on records its subscription; a late, older one changes nothing.
-- Same rules as apply() in backend/supabase/functions/_shared/stripe.ts, which the tests run.
drop function if exists public.entitlement_extend(text, timestamptz);
create or replace function public.entitlement_extend(p_customer text, p_until timestamptz, p_subscription text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.entitlements
     set stripe_subscription = case when supporter_until is null or p_until >= supporter_until
                                    then coalesce(p_subscription, stripe_subscription) else stripe_subscription end,
         supporter_until = greatest(coalesce(supporter_until, p_until), p_until), updated_at = now()
   where stripe_customer = p_customer;
  return found;
end $$;

-- customer.subscription.deleted: end at the time the subscription ended (never extends), and only
-- if it is the subscription that paid for the current period: Stripe can deliver events late.
drop function if exists public.entitlement_end(text, timestamptz);
create or replace function public.entitlement_end(p_customer text, p_at timestamptz, p_subscription text)
returns void language sql security definer set search_path = public as $$
  update public.entitlements set supporter_until = least(supporter_until, p_at), updated_at = now()
   where stripe_customer = p_customer
     and (stripe_subscription is null or p_subscription is null or stripe_subscription = p_subscription);
$$;

revoke all on function public.entitlement_link(uuid, text, timestamptz) from public, anon, authenticated;
revoke all on function public.entitlement_extend(text, timestamptz, text) from public, anon, authenticated;
revoke all on function public.entitlement_end(text, timestamptz, text) from public, anon, authenticated;
