-- Supporter status for Supabase (Postgres). Not applied anywhere: no project exists yet.
-- One grant per payment (a subscription, or a one-time checkout). A reader is a supporter until
-- the latest end of their grants, which `entitlements.supporter_until` holds for the page.
-- The same rules as apply() in backend/supabase/functions/_shared/stripe.ts, which the tests run:
-- a grant only ever takes a later paid date or an earlier end, so Stripe's repeated, late and
-- out-of-order events give the same result. Readers can only read their own entitlements row.

create table if not exists public.entitlements (
  user_id uuid primary key references auth.users on delete cascade,
  supporter_until timestamptz,
  stripe_customer text unique,
  updated_at timestamptz not null default now()
);
alter table public.entitlements drop column if exists stripe_subscription;
alter table public.entitlements enable row level security;
drop policy if exists "read own entitlement" on public.entitlements;
create policy "read own entitlement" on public.entitlements for select using (user_id = auth.uid());

create table if not exists public.entitlement_grants (
  user_id uuid not null references auth.users on delete cascade,
  source text not null,                 -- the Stripe subscription id, or the one-time checkout's id
  kind text not null check (kind in ('subscription', 'one_time')),
  paid_until timestamptz,               -- the latest paid date seen for it
  ended_at timestamptz,                 -- when a subscription ended; nothing can carry it past this
  primary key (user_id, source)
);
alter table public.entitlement_grants enable row level security;   -- no policy: only the webhook

-- Event ids already stored, so a repeated delivery is skipped. Stripe retries for up to 3 days, so
-- rows older than that could be cleared on a schedule; nothing clears them yet.
create table if not exists public.stripe_events (
  id text primary key,
  handled_at timestamptz not null default now()
);
alter table public.stripe_events enable row level security;        -- no policy: only the webhook

create or replace function public.refresh_supporter(p_user uuid)
returns void language sql security definer set search_path = public as $$
  update public.entitlements
     set supporter_until = (select max(case when ended_at is null then paid_until else least(paid_until, ended_at) end)
                              from public.entitlement_grants where user_id = p_user),
         updated_at = now()
   where user_id = p_user;
$$;

-- checkout.session.completed: tie the account to the customer, and record the grant it names.
drop function if exists public.entitlement_link(uuid, text, timestamptz);
create or replace function public.entitlement_link(p_event text, p_user uuid, p_customer text, p_source text, p_kind text, p_until timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_event is not null and exists (select 1 from public.stripe_events where id = p_event) then return; end if;
  insert into public.entitlements (user_id, stripe_customer) values (p_user, p_customer)
  on conflict (user_id) do update set stripe_customer = coalesce(excluded.stripe_customer, entitlements.stripe_customer), updated_at = now();
  if p_source is not null then
    insert into public.entitlement_grants (user_id, source, kind, paid_until) values (p_user, p_source, p_kind, p_until)
    on conflict (user_id, source) do update set paid_until = greatest(entitlement_grants.paid_until, excluded.paid_until);
  end if;
  perform public.refresh_supporter(p_user);
  if p_event is not null then insert into public.stripe_events (id) values (p_event) on conflict do nothing; end if;
end $$;

-- invoice.paid: the subscription's grant runs to the end of the paid period. False if no account
-- has this customer yet, so the webhook answers 409 and Stripe retries.
drop function if exists public.entitlement_extend(text, timestamptz);
drop function if exists public.entitlement_extend(text, timestamptz, text);
create or replace function public.entitlement_extend(p_event text, p_customer text, p_source text, p_until timestamptz)
returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if p_event is not null and exists (select 1 from public.stripe_events where id = p_event) then return true; end if;
  select user_id into u from public.entitlements where stripe_customer = p_customer;
  if u is null then return false; end if;
  insert into public.entitlement_grants (user_id, source, kind, paid_until) values (u, p_source, 'subscription', p_until)
  on conflict (user_id, source) do update set paid_until = greatest(entitlement_grants.paid_until, excluded.paid_until);
  perform public.refresh_supporter(u);
  if p_event is not null then insert into public.stripe_events (id) values (p_event) on conflict do nothing; end if;
  return true;
end $$;

-- customer.subscription.deleted: that subscription's grant ends when it ended. Other grants are
-- untouched. False if no account has this customer yet (Stripe retries).
drop function if exists public.entitlement_end(text, timestamptz);
drop function if exists public.entitlement_end(text, timestamptz, text);
create or replace function public.entitlement_end(p_event text, p_customer text, p_source text, p_at timestamptz)
returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if p_event is not null and exists (select 1 from public.stripe_events where id = p_event) then return true; end if;
  select user_id into u from public.entitlements where stripe_customer = p_customer;
  if u is null then return false; end if;
  insert into public.entitlement_grants (user_id, source, kind, ended_at) values (u, p_source, 'subscription', p_at)
  on conflict (user_id, source) do update set ended_at = least(coalesce(entitlement_grants.ended_at, excluded.ended_at), excluded.ended_at);
  perform public.refresh_supporter(u);
  if p_event is not null then insert into public.stripe_events (id) values (p_event) on conflict do nothing; end if;
  return true;
end $$;

revoke all on function public.refresh_supporter(uuid) from public, anon, authenticated;
revoke all on function public.entitlement_link(text, uuid, text, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.entitlement_extend(text, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.entitlement_end(text, text, text, timestamptz) from public, anon, authenticated;
