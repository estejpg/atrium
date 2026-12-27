#!/usr/bin/env bash
# Runs docs/backend/support.sql against a THROWAWAY local Postgres and checks it. It never
# connects anywhere but the socket you give it, and makes and drops its own databases.
#   PGSOCK=/tmp/pgsock PGPORT=55432 PGUSER=tester tests/sql/support.sh [path/to/support.sql]
set -uo pipefail   # not -e: every check runs and reports
SQL="${1:-docs/backend/support.sql}"
HERE="$(cd "$(dirname "$0")" && pwd)"
: "${PGSOCK:?set PGSOCK to the local socket directory}" "${PGPORT:?}" "${PGUSER:?}"
q() { PGOPTIONS="-c client_min_messages=warning" psql -h "$PGSOCK" -p "$PGPORT" -U "$PGUSER" -X -q -v ON_ERROR_STOP=1 -At "$@"; }
run() { q "$@" > /dev/null || { echo "ERROR running: $*"; fail=1; }; }
fail=0
check() { if [ "$2" == "$3" ]; then echo "pass  $1"; else echo "FAIL  $1: got [$2], want [$3]"; fail=1; fi; }
fresh() { run -d postgres -c "drop database if exists t_support" -c "create database t_support"; run -d t_support -f "$HERE/supabase-stub.sql"; }
U=3f2b1c4d-1111-4222-8333-944445555666; V=9a9a9a9a-1111-4222-8333-944445555666
until_of() { q -d t_support -c "select coalesce(to_char(supporter_until at time zone 'UTC','YYYY-MM-DD'),'none') from public.entitlements where user_id = '$1'"; }

echo "== bringing over a row from the first draft"
fresh
run -d t_support -c "insert into auth.users values ('$U'), ('$V')" \
  -c "create table public.entitlements (user_id uuid primary key references auth.users, supporter_until timestamptz, stripe_customer text unique, stripe_subscription text, updated_at timestamptz not null default now())" \
  -c "insert into public.entitlements values ('$U', '2027-06-01', 'cus_old', 'sub_old', now())"
run -d t_support -f "$SQL"
check "an earlier supporter date survives the change" "$(until_of $U)" "2027-06-01"
run -d t_support -c "select entitlement_link('evt_1', '$U', 'cus_new', 'cs_1', 'one_time', '2027-03-01')"
check "and survives the next event, a shorter grant" "$(until_of $U)" "2027-06-01"
run -d t_support -c "select entitlement_extend('evt_2', 'cus_old', 'sub_old', '2027-09-01')"
check "the old subscription's renewal still finds its reader" "$(until_of $U)" "2027-09-01"
run -d t_support -f "$SQL"
check "running the file again changes nothing" "$(until_of $U)" "2027-09-01"

echo "== two first-draft rows naming one subscription (synthetic)"
for order in A-B B-A; do
  fresh
  run -d t_support -c "insert into auth.users values ('$U'), ('$V')" \
    -c "create table public.entitlements (user_id uuid primary key references auth.users, supporter_until timestamptz, stripe_customer text unique, stripe_subscription text, updated_at timestamptz not null default now())"
  if [ $order = A-B ]; then rows="('$U','2027-02-01','cus_2','sub_1',now()), ('$V','2027-03-01','cus_1','sub_1',now())"; else rows="('$V','2027-03-01','cus_1','sub_1',now()), ('$U','2027-02-01','cus_2','sub_1',now())"; fi
  run -d t_support -c "insert into public.entitlements values $rows"
  check "$order: the preflight lists the subscription and both readers" "$(q -d t_support -f "$(dirname "$SQL")/support-preflight.sql" | cut -d'|' -f1,2 | sort -u | tr '\n' ' ')" "shared_old_rows|sub_1 "
  run -d t_support -f "$SQL"
  check "$order: neither reader is given the subscription" "$(q -d t_support -c "select count(*) from public.entitlement_grants where source = 'sub_1'")" "0"
  check "$order: both old dates are kept" "$(until_of $U) $(until_of $V)" "2027-02-01 2027-03-01"
  check "$order: each reader's row is noted for review" "$(q -d t_support -c "select count(distinct user_id) from public.stripe_conflicts where detail like 'the old rows gave sub_1%'")" "2"
  check "$order: a later renewal is refused for retry, not given to either" "$(q -d t_support -c "select entitlement_extend('r1', 'cus_1', 'sub_1', '2027-09-01')")" "f"
  run -d t_support -c "select entitlement_end('r2', 'cus_1', 'sub_1', '2027-01-15')"
  check "$order: dates unchanged after the renewal and cancellation" "$(until_of $U) $(until_of $V)" "2027-02-01 2027-03-01"
done

echo "== an old row naming a subscription another reader already holds (synthetic: after a partial run)"
fresh
run -d t_support -c "insert into auth.users values ('$U'), ('$V')" \
  -c "create table public.entitlements (user_id uuid primary key references auth.users, supporter_until timestamptz, stripe_customer text unique, stripe_subscription text, updated_at timestamptz not null default now())" \
  -c "create table public.entitlement_grants (user_id uuid not null references auth.users on delete cascade, source text not null, kind text not null, paid_until timestamptz, ended_at timestamptz, primary key (user_id, source))" \
  -c "create table public.stripe_customers (customer text primary key, user_id uuid not null references auth.users on delete cascade)" \
  -c "insert into public.entitlement_grants values ('$U', 'sub_1', 'subscription', '2027-06-01', null)" \
  -c "insert into public.stripe_customers values ('cus_1', '$U')" \
  -c "insert into public.entitlements values ('$U', null, null, null, now()), ('$V', '2027-03-01', 'cus_1', 'sub_1', now())"
check "the preflight lists the held subscription and the taken customer" "$(q -d t_support -f "$(dirname "$SQL")/support-preflight.sql" | cut -d'|' -f1,2 | tr '\n' ' ')" "already_held|sub_1 customer_taken|cus_1 "
check "the file stops when run with ON_ERROR_STOP" "$(q -d t_support -f "$SQL" > /dev/null 2>&1; echo $?)" "3"
check "...leaving the old rows in place" "$(q -d t_support -c "select count(*) from information_schema.columns where table_name = 'entitlements' and column_name = 'stripe_subscription'")" "1"
check "...the existing grant untouched and nothing given to the old row's reader" "$(q -d t_support -c "select string_agg(user_id::text || ' ' || source, ',') from public.entitlement_grants" | sed "s/$U/A/")" "A sub_1"
check "...and the new functions not yet created" "$(q -d t_support -c "select count(*) from pg_proc where proname = 'entitlement_extend' and pronargs = 4")" "0"

echo "== sequences"
fresh
run -d t_support -c "insert into auth.users values ('$U'), ('$V')" -f "$SQL"
run -d t_support -c "select entitlement_link('e1', '$U', 'cus_A', 'sub_A', 'subscription', null)" \
  -c "select entitlement_link('e2', '$U', 'cus_B', 'sub_B', 'subscription', null)" \
  -c "select entitlement_extend('e3', 'cus_A', 'sub_A', '2027-03-01')"
check "two customers: the first one's invoice still counts" "$(until_of $U)" "2027-03-01"
run -d t_support -c "select entitlement_extend('e4', 'cus_B', 'sub_B', '2027-05-01')" -c "select entitlement_end('e5', 'cus_B', 'sub_B', '2027-01-15')"
check "the second one's cancellation counts and caps only its grant" "$(until_of $U)" "2027-03-01"
run -d t_support -c "select entitlement_extend('e6', 'cus_B', 'sub_B', '2027-05-01')"
check "an old invoice after the cancellation can't extend it" "$(until_of $U)" "2027-03-01"
run -d t_support -c "select entitlement_link('e7', '$U', 'cus_A', 'cs_9', 'one_time', '2027-12-30')" -c "select entitlement_end('e8', 'cus_A', 'sub_A', '2027-01-10')"
check "cancelling a subscription leaves a one-time grant alone" "$(until_of $U)" "2027-12-30"
run -d t_support -c "select entitlement_link('e7', '$U', 'cus_A', 'cs_9', 'one_time', '2028-12-30')"
check "an event id already handled is skipped" "$(until_of $U)" "2027-12-30"
check "an invoice for a subscription no checkout started asks Stripe to retry" "$(q -d t_support -c "select entitlement_extend('e9', 'cus_nobody', 'sub_x', '2027-03-01')")" "f"
run -d t_support -c "select entitlement_extend('e9', 'cus_nobody', 'sub_x', '2027-03-01')"
check "...and is noted once, so it isn't lost silently if Stripe gives up" "$(q -d t_support -c "select count(*) from public.stripe_conflicts where detail like 'no reader is credited with sub_x%'")" "1"
run -d t_support -c "select entitlement_link('e10', '$V', 'cus_A', 'sub_V', 'subscription', null)"
check "a customer isn't moved to another account" "$(q -d t_support -c "select user_id from public.stripe_customers where customer = 'cus_A'")" "$U"
check "readers can't call the functions" "$(q -d t_support -c "select has_function_privilege('authenticated', 'public.entitlement_extend(text,text,text,timestamptz)', 'execute')")" "f"
run -d t_support -c "grant select on public.entitlements to authenticated"   # as Supabase grants by default
check "readers see only their own row" "$(q -d t_support -c "set role authenticated" -c "set request.jwt.claim.sub = '$V'" -c "select string_agg(user_id::text, ',') from public.entitlements")" "$V"

echo "== one Stripe customer paying for two readers (synthetic)"
for order in U-first V-first invoices-first; do
  fresh
  run -d t_support -c "insert into auth.users values ('$U'), ('$V')" -f "$SQL"
  coU="select entitlement_link('s1', '$U', 'cus_shared', 'sub_U', 'subscription', null)"
  coV="select entitlement_link('s2', '$V', 'cus_shared', 'sub_V', 'subscription', null)"
  payU="select entitlement_extend('s3', 'cus_shared', 'sub_U', '2027-01-28')"
  payV="select entitlement_extend('s4', 'cus_shared', 'sub_V', '2027-02-27')"
  endV="select entitlement_end('s5', 'cus_shared', 'sub_V', '2027-01-05')"
  case $order in
    U-first) run -d t_support -c "$coU" -c "$coV" -c "$payU" -c "$payV" -c "$endV" ;;
    V-first) run -d t_support -c "$coV" -c "$coU" -c "$payU" -c "$payV" -c "$endV" ;;
    # Stripe retries a refused invoice; here it is sent again after both checkouts
    invoices-first) run -d t_support -c "$payU" -c "$payV" -c "$endV" -c "$coU" -c "$coV" -c "$payU" -c "$payV" -c "$endV" ;;
  esac
  check "$order: the first reader gets their own subscription only" "$(until_of $U)" "2027-01-28"
  check "$order: the second reader gets theirs, capped by its cancellation" "$(until_of $V)" "2027-01-05"
  check "$order: the shared customer is noted for review" "$(q -d t_support -c "select count(*) from public.stripe_conflicts where detail like 'customer cus_shared%'")" "1"
done
run -d t_support -c "select entitlement_link('s6', '$V', 'cus_shared', 'sub_U', 'subscription', null)" -c "select entitlement_extend('s7', 'cus_shared', 'sub_U', '2027-06-01')"
check "a subscription claimed by a second reader's checkout is credited to nobody else" "$(until_of $V)" "2027-01-05"
check "...and is noted for review" "$(q -d t_support -c "select count(*) from public.stripe_conflicts where detail like 'sub_U was started%'")" "1"

echo "== two events for one reader at the same moment"
fresh
run -d t_support -c "insert into auth.users values ('$U')" -f "$SQL"
run -d t_support -c "select entitlement_link('c0', '$U', 'cus_1', 'sub_1', 'subscription', null)" -c "select entitlement_link('c0b', '$U', 'cus_1', 'sub_2', 'subscription', null)" -c "select entitlement_link('c0c', '$U', 'cus_1', 'sub_3', 'subscription', null)"
# the first holds its transaction open after writing a long subscription grant
q -d t_support -c "begin" -c "select entitlement_extend('c1', 'cus_1', 'sub_1', '2027-12-01')" -c "select pg_sleep(3)" -c "commit" > /dev/null &
sleep 1
# the second writes a shorter one-time grant while the first is still open
run -d t_support -c "select entitlement_link('c2', '$U', 'cus_1', 'cs_1', 'one_time', '2027-03-01')"
wait
check "the later end of both grants wins, whichever finishes first" "$(until_of $U)" "2027-12-01"
check "both grants are stored" "$(q -d t_support -c "select count(*) from public.entitlement_grants where user_id = '$U' and source in ('sub_1', 'cs_1') and paid_until is not null")" "2"
# the same with two invoices for two subscriptions, which take no lock of their own before writing
q -d t_support -c "begin" -c "select entitlement_extend('c3', 'cus_1', 'sub_2', '2028-06-01')" -c "select pg_sleep(3)" -c "commit" > /dev/null &
sleep 1
run -d t_support -c "select entitlement_extend('c4', 'cus_1', 'sub_3', '2027-04-01')"
wait
check "two invoices at once: the later end still wins" "$(until_of $U)" "2028-06-01"

run -d postgres -c "drop database if exists t_support"
exit $fail
