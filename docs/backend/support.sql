-- Supporter status for Supabase (Postgres). Not applied anywhere: no project exists yet.
-- The same `entitlements` table as the draft in docs/backend/schema.sql (pull request #7), plus the
-- three functions the Stripe webhook calls with the service key. Readers can only read their own row.

create table if not exists public.entitlements (
  user_id uuid primary key references auth.users on delete cascade,
  supporter_until timestamptz,
  stripe_customer text unique,
  updated_at timestamptz not null default now()
);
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
create or replace function public.entitlement_extend(p_customer text, p_until timestamptz)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.entitlements
     set supporter_until = greatest(coalesce(supporter_until, p_until), p_until), updated_at = now()
   where stripe_customer = p_customer;
  return found;
end $$;

-- customer.subscription.deleted: end at the time the subscription ended (never extends).
create or replace function public.entitlement_end(p_customer text, p_at timestamptz)
returns void language sql security definer set search_path = public as $$
  update public.entitlements set supporter_until = least(supporter_until, p_at), updated_at = now()
   where stripe_customer = p_customer;
$$;

revoke all on function public.entitlement_link(uuid, text, timestamptz) from public, anon, authenticated;
revoke all on function public.entitlement_extend(text, timestamptz) from public, anon, authenticated;
revoke all on function public.entitlement_end(text, timestamptz) from public, anon, authenticated;
