-- Read-only (it makes one temporary function, gone when the session ends). Run before support.sql
-- over a database that may still have the first draft's entitlements columns. Each row is something
-- support.sql would hold back or stop on:
--   shared_old_rows  - two or more readers' old rows name the subscription; it will be credited to nobody
--   already_held     - an old row names a subscription another reader already holds; support.sql stops
--   customer_taken   - an old row's customer is already linked to another reader; only noted
-- No rows means support.sql won't hold back, stop on or note any old row. It says nothing about
-- events that arrive later, or about subscriptions no Atrium checkout started.
create or replace function pg_temp.atrium_support_preflight()
returns table (finding text, stripe_id text, user_id uuid, other_reader uuid, old_date timestamptz)
language plpgsql as $f$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'entitlements' and column_name = 'stripe_subscription') then
    return;  -- no first-draft rows left to bring over
  end if;
  return query execute $q$
    select 'shared_old_rows', e.stripe_subscription, e.user_id, null::uuid, e.supporter_until
      from public.entitlements e
     where e.stripe_subscription in (select stripe_subscription from public.entitlements where stripe_subscription is not null
                                      group by stripe_subscription having count(*) > 1)$q$;
  if to_regclass('public.entitlement_grants') is not null then
    return query execute $q$
      select 'already_held', e.stripe_subscription, e.user_id, g.user_id, e.supporter_until
        from public.entitlements e join public.entitlement_grants g
          on g.source = e.stripe_subscription and g.user_id <> e.user_id and g.kind <> 'legacy'$q$;
  end if;
  if to_regclass('public.stripe_customers') is not null and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'entitlements' and column_name = 'stripe_customer') then
    return query execute $q$
      select 'customer_taken', e.stripe_customer, e.user_id, c.user_id, e.supporter_until
        from public.entitlements e join public.stripe_customers c on c.customer = e.stripe_customer and c.user_id <> e.user_id$q$;
  end if;
end $f$;
select * from pg_temp.atrium_support_preflight() order by 1, 2, 3;
