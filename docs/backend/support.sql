-- Supporter status for Supabase (Postgres). Not applied to any hosted project: none exists yet.
-- Tested only on a throwaway local Postgres 16 with stand-ins for Supabase's auth schema
-- (tests/sql/support.sh). One grant per payment (a subscription, or a one-time checkout). A
-- reader is a supporter until the latest end of their grants, which `entitlements.supporter_until`
-- holds for the page. The same rules as apply() in backend/supabase/functions/_shared/stripe.ts:
-- a grant only ever takes a later paid date or an earlier end, so Stripe's repeated, late and
-- out-of-order events give the same result. Readers can only read their own entitlements row.
-- Safe to run again, and safe over the earlier draft of this file (see "Bringing older rows over").

create table if not exists public.entitlements (
  user_id uuid primary key references auth.users on delete cascade,
  supporter_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.entitlements enable row level security;
drop policy if exists "read own entitlement" on public.entitlements;
create policy "read own entitlement" on public.entitlements for select using (user_id = auth.uid());

-- Every Stripe customer a reader's checkouts made. Payment Links can make a new customer for
-- each checkout, so one reader can have several. Nothing is credited by customer: invoices and
-- cancellations go to the reader whose checkout started the subscription. A customer seen on a
-- second reader's checkout stays with the first and is noted in stripe_conflicts.
create table if not exists public.stripe_customers (
  customer text primary key,
  user_id uuid not null references auth.users on delete cascade
);
alter table public.stripe_customers enable row level security;     -- no policy: only the webhook

create table if not exists public.entitlement_grants (
  user_id uuid not null references auth.users on delete cascade,
  source text not null,                 -- the subscription id, the one-time checkout's id, or 'legacy'
  kind text not null,
  paid_until timestamptz,               -- the latest paid date seen for it
  ended_at timestamptz,                 -- when a subscription ended; nothing can carry it past this
  primary key (user_id, source)
);
alter table public.entitlement_grants drop constraint if exists entitlement_grants_kind_check;
alter table public.entitlement_grants add constraint entitlement_grants_kind_check check (kind in ('subscription', 'one_time', 'legacy'));
alter table public.entitlement_grants enable row level security;   -- no policy: only the webhook
-- a subscription or a one-time checkout belongs to one reader only
create unique index if not exists entitlement_grants_one_reader on public.entitlement_grants (source) where kind <> 'legacy';

-- What couldn't be credited to one reader without guessing, kept for someone to look at.
create table if not exists public.stripe_conflicts (
  id bigint generated always as identity primary key,
  event text,
  user_id uuid references auth.users on delete set null,
  detail text not null,
  noted_at timestamptz not null default now()
);
alter table public.stripe_conflicts enable row level security;     -- no policy: only the webhook

-- Event ids already stored, so a repeated delivery is skipped. Stripe retries for up to 3 days, so
-- rows older than that could be cleared on a schedule; nothing clears them yet.
create table if not exists public.stripe_events (
  id text primary key,
  handled_at timestamptz not null default now()
);
alter table public.stripe_events enable row level security;        -- no policy: only the webhook

-- Bringing older rows over, from the first draft (one date, one customer and one subscription per
-- reader). A date already given becomes a 'legacy' grant, so recomputing from grants can't take it
-- away; the customer moves to stripe_customers; the subscription becomes that reader's grant, so its
-- renewals and cancellation still find them. Then the old columns go.
-- The first draft didn't keep a subscription to one row, so two readers' rows can name the same one.
-- That subscription is given to neither: each reader keeps their old date, and each row is noted in
-- stripe_conflicts. Until someone decides, its invoices get 409 and are noted too.
-- If an old row names a subscription that another reader already holds a grant for (possible only
-- after a run that failed part way and went on, or old rows restored later), this step stops and
-- changes nothing, because that grant would keep receiving the subscription's events. Run this file
-- with psql -v ON_ERROR_STOP=1 (or --single-transaction), so that a stop also stops the file.
-- support-preflight.sql lists both cases beforehand.
do $$
declare
  held int;
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'entitlements' and column_name = 'stripe_subscription') then
    select count(*) into held from public.entitlements e
     where exists (select 1 from public.entitlement_grants g where g.source = e.stripe_subscription and g.user_id <> e.user_id and g.kind <> 'legacy');
    if held > 0 then
      raise exception 'support.sql stopped: % old row(s) name a subscription another reader already holds; nothing was changed. Run support-preflight.sql.', held;
    end if;
    create temporary table old_subscription on commit drop as
      select e.user_id, e.stripe_subscription as source, count(*) over (partition by e.stripe_subscription) > 1 as shared
        from public.entitlements e where e.stripe_subscription is not null;
    insert into public.stripe_conflicts (user_id, detail)
      select user_id, 'the old rows gave ' || source || ' to more than one reader; credited to nobody' from old_subscription where shared;
    insert into public.entitlement_grants (user_id, source, kind)
      select user_id, source, 'subscription' from old_subscription where not shared
      on conflict (user_id, source) do nothing;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'entitlements' and column_name = 'stripe_customer') then
    -- nothing is credited by customer, so a customer another reader already has is only noted
    insert into public.stripe_conflicts (user_id, detail)
      select e.user_id, 'the old row''s customer ' || e.stripe_customer || ' is already linked to another reader' from public.entitlements e
       where exists (select 1 from public.stripe_customers c where c.customer = e.stripe_customer and c.user_id <> e.user_id);
    insert into public.stripe_customers (customer, user_id)
      select stripe_customer, user_id from public.entitlements where stripe_customer is not null
      on conflict (customer) do nothing;
    alter table public.entitlements drop column stripe_customer;
  end if;
  insert into public.entitlement_grants (user_id, source, kind, paid_until)
    select e.user_id, 'legacy', 'legacy', e.supporter_until from public.entitlements e
     where e.supporter_until is not null
    on conflict (user_id, source) do nothing;
  alter table public.entitlements drop column if exists stripe_subscription;
end $$;

-- Takes the reader's entitlements row lock before anything else, so two events for one reader
-- run one after the other. Without it, two grants written at once could each recompute the date
-- without seeing the other, and the second would overwrite the first.
create or replace function public.lock_reader(p_user uuid)
returns void language sql security definer set search_path = public as $$
  insert into public.entitlements (user_id) values (p_user)
  on conflict (user_id) do update set updated_at = now();
$$;

create or replace function public.refresh_supporter(p_user uuid)
returns void language sql security definer set search_path = public as $$
  update public.entitlements
     set supporter_until = (select max(case when ended_at is null then paid_until else least(paid_until, ended_at) end)
                              from public.entitlement_grants where user_id = p_user),
         updated_at = now()
   where user_id = p_user;
$$;

-- checkout.session.completed and checkout.session.async_payment_succeeded: tie the account to
-- the checkout's customer, and record the grant it names, if it was paid.
drop function if exists public.entitlement_link(uuid, text, timestamptz);
create or replace function public.entitlement_link(p_event text, p_user uuid, p_customer text, p_source text, p_kind text, p_until timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.lock_reader(p_user);
  if p_event is not null and exists (select 1 from public.stripe_events where id = p_event) then return; end if;
  if p_customer is not null then
    if exists (select 1 from public.stripe_customers where customer = p_customer and user_id <> p_user) then
      insert into public.stripe_conflicts (event, user_id, detail) values (p_event, p_user, 'customer ' || p_customer || ' is also linked to another reader');
    else
      insert into public.stripe_customers (customer, user_id) values (p_customer, p_user) on conflict (customer) do nothing;
    end if;
  end if;
  if p_source is not null then
    if exists (select 1 from public.entitlement_grants where source = p_source and user_id <> p_user) then
      -- fail closed: credited to nobody, kept for review
      insert into public.stripe_conflicts (event, user_id, detail) values (p_event, p_user, p_source || ' was started by another reader''s checkout; credited to nobody');
    else
      insert into public.entitlement_grants (user_id, source, kind, paid_until) values (p_user, p_source, p_kind, p_until)
      on conflict (user_id, source) do update set paid_until = greatest(entitlement_grants.paid_until, excluded.paid_until);
    end if;
  end if;
  perform public.refresh_supporter(p_user);
  if p_event is not null then insert into public.stripe_events (id) values (p_event) on conflict do nothing; end if;
end $$;

-- invoice.paid: the subscription's grant runs to the end of the paid period. False if no checkout
-- has started this subscription yet, so the webhook answers 409 and Stripe retries.
drop function if exists public.entitlement_extend(text, timestamptz);
drop function if exists public.entitlement_extend(text, timestamptz, text);
create or replace function public.entitlement_extend(p_event text, p_customer text, p_source text, p_until timestamptz)
returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  -- the reader whose checkout started this subscription, never whoever has the customer
  select user_id into u from public.entitlement_grants where source = p_source and kind = 'subscription';
  if u is null then
    -- noted once per event, so that one Stripe stops retrying is still visible
    insert into public.stripe_conflicts (event, detail)
      select p_event, 'no reader is credited with ' || p_source || ' yet; Stripe was asked to retry'
       where not exists (select 1 from public.stripe_conflicts where event is not distinct from p_event and detail like 'no reader is credited with%');
    return false;
  end if;
  perform public.lock_reader(u);
  if p_event is not null and exists (select 1 from public.stripe_events where id = p_event) then return true; end if;
  insert into public.entitlement_grants (user_id, source, kind, paid_until) values (u, p_source, 'subscription', p_until)
  on conflict (user_id, source) do update set paid_until = greatest(entitlement_grants.paid_until, excluded.paid_until);
  perform public.refresh_supporter(u);
  if p_event is not null then insert into public.stripe_events (id) values (p_event) on conflict do nothing; end if;
  return true;
end $$;

-- customer.subscription.deleted: that subscription's grant ends when it ended. Other grants are
-- untouched. False if no checkout has started this subscription yet (Stripe retries).
drop function if exists public.entitlement_end(text, timestamptz);
drop function if exists public.entitlement_end(text, timestamptz, text);
create or replace function public.entitlement_end(p_event text, p_customer text, p_source text, p_at timestamptz)
returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  -- the reader whose checkout started this subscription, never whoever has the customer
  select user_id into u from public.entitlement_grants where source = p_source and kind = 'subscription';
  if u is null then
    -- noted once per event, so that one Stripe stops retrying is still visible
    insert into public.stripe_conflicts (event, detail)
      select p_event, 'no reader is credited with ' || p_source || ' yet; Stripe was asked to retry'
       where not exists (select 1 from public.stripe_conflicts where event is not distinct from p_event and detail like 'no reader is credited with%');
    return false;
  end if;
  perform public.lock_reader(u);
  if p_event is not null and exists (select 1 from public.stripe_events where id = p_event) then return true; end if;
  insert into public.entitlement_grants (user_id, source, kind, ended_at) values (u, p_source, 'subscription', p_at)
  on conflict (user_id, source) do update set ended_at = least(coalesce(entitlement_grants.ended_at, excluded.ended_at), excluded.ended_at);
  perform public.refresh_supporter(u);
  if p_event is not null then insert into public.stripe_events (id) values (p_event) on conflict do nothing; end if;
  return true;
end $$;

revoke all on function public.lock_reader(uuid) from public, anon, authenticated;
revoke all on function public.refresh_supporter(uuid) from public, anon, authenticated;
revoke all on function public.entitlement_link(text, uuid, text, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.entitlement_extend(text, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.entitlement_end(text, text, text, timestamptz) from public, anon, authenticated;
