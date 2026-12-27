-- Accounts and sync of marks, for Supabase (Postgres). Not applied anywhere: no project exists yet.
-- Builds on the draft in docs/backend/schema.sql (pull request #7) and replaces its marks part:
-- rows are pushed in batches, a tombstone keeps no colour or words, and the future-edit check
-- also covers a new row. Run in a new project with `supabase db push`, or in the SQL editor.

create table if not exists public.marks (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  kind text not null check (kind in ('bookmark', 'highlight', 'note')),
  target jsonb not null check (jsonb_typeof(target) = 'object' and pg_column_size(target) <= 2000),
  hue text check (hue in ('gold', 'green', 'blue', 'rose', 'lilac')),
  note text check (char_length(note) <= 20000),
  made bigint not null,
  edited bigint not null,
  deleted bigint,                                   -- a tombstone: the mark was removed at this time
  server_seen timestamptz not null default clock_timestamp(),
  primary key (user_id, id),
  check (deleted is null or (hue is null and note is null))
);
create index if not exists marks_pull on public.marks (user_id, server_seen, id);

alter table public.marks enable row level security;
drop policy if exists "own marks" on public.marks;
drop policy if exists "own marks read" on public.marks;
create policy "own marks read" on public.marks for select using (user_id = auth.uid());
-- No insert, update or delete policy: rows change only through push_marks.

-- Store a batch. For each id the later `edited` wins; an edit more than a day ahead of the
-- server's clock is refused, so a device with a wrong clock cannot win every conflict. The
-- answer names the refused ids, so the device keeps sending them and can tell the reader:
--   {"stored": <rows written>, "refused": [<ids more than a day ahead>]}
-- security definer so it can write past the read-only policy; it writes only auth.uid()'s rows.
drop function if exists public.push_marks(jsonb);
create or replace function public.push_marks(ms jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  limit_ms bigint := (extract(epoch from now() + interval '1 day') * 1000)::bigint;
  n integer;
  ahead jsonb;
begin
  if me is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if jsonb_typeof(ms) <> 'array' or jsonb_array_length(ms) > 1000 then raise exception 'bad batch' using errcode = '22023'; end if;
  with given as (
    select distinct on (r.id) r.*
    from jsonb_to_recordset(ms) as r(id text, kind text, target jsonb, hue text, note text, made bigint, edited bigint, deleted bigint)
    where r.edited < limit_ms
    order by r.id, r.edited desc
  ), stored as (
    insert into public.marks as x (user_id, id, kind, target, hue, note, made, edited, deleted, server_seen)
    select me, g.id, g.kind, g.target,
           case when g.deleted is null then g.hue end, case when g.deleted is null then g.note end,
           g.made, g.edited, g.deleted, clock_timestamp()
    from given g
    on conflict (user_id, id) do update
      set kind = excluded.kind, target = excluded.target, hue = excluded.hue, note = excluded.note,
          made = excluded.made, edited = excluded.edited, deleted = excluded.deleted, server_seen = clock_timestamp()
      where excluded.edited > x.edited
    returning 1
  )
  select count(*) into n from stored;
  select coalesce(jsonb_agg(distinct r.id), '[]'::jsonb) into ahead
    from jsonb_to_recordset(ms) as r(id text, edited bigint) where r.edited >= limit_ms;
  return jsonb_build_object('stored', n, 'refused', ahead);
end $$;
revoke all on function public.push_marks(jsonb) from public, anon;
grant execute on function public.push_marks(jsonb) to authenticated;

-- Tombstones are kept for as long as the account exists. Each holds an id, a kind, a place and
-- two times, no colour and no words. Deleting them after any fixed time would let a device that
-- was offline longer, or that cleared its sync state, bring removed marks back to every device.
-- They go only with the account (on delete cascade above).
drop function if exists public.prune_tombstones();
