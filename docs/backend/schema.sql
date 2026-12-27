-- Draft schema for accounts, sync and entitlements (Supabase / Postgres). Not applied anywhere.

-- One row per account; auth.users is Supabase's own table of signed-in people.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  display_name text
);

-- A reader's marks, the same shape as the device's `atrium-marks` export.
create table public.marks (
  user_id uuid not null references auth.users on delete cascade,
  id text not null,                       -- the device's own id for the mark
  kind text not null check (kind in ('bookmark', 'highlight', 'note')),
  target jsonb not null,                  -- {slug, c, vs} for Scripture, {work, page, at, name} for the library
  hue text check (hue in ('gold', 'green', 'blue', 'rose', 'lilac')),
  note text check (char_length(note) <= 20000),
  made bigint not null,                   -- device time, ms
  edited bigint not null,                 -- device time, ms; the newer edit wins
  deleted bigint,                         -- a tombstone, so a removal reaches other devices
  server_seen timestamptz not null default now(),
  primary key (user_id, id)
);
create index marks_pull on public.marks (user_id, server_seen);

-- Keep whichever copy has the later edit; reject edit times far in the future.
create or replace function public.push_mark(m public.marks) returns void
language sql security invoker as $$
  insert into public.marks as x (user_id, id, kind, target, hue, note, made, edited, deleted, server_seen)
  values (auth.uid(), m.id, m.kind, m.target, m.hue, m.note, m.made, m.edited, m.deleted, now())
  on conflict (user_id, id) do update
    set kind = excluded.kind, target = excluded.target, hue = excluded.hue, note = excluded.note,
        edited = excluded.edited, deleted = excluded.deleted, server_seen = now()
    where excluded.edited > x.edited
      and excluded.edited < (extract(epoch from now() + interval '1 day') * 1000);
$$;

-- What an account has paid for. Written only by the payment webhook (service role), read by its owner.
create table public.entitlements (
  user_id uuid primary key references auth.users on delete cascade,
  supporter_until timestamptz,
  stripe_customer text unique,
  updated_at timestamptz not null default now()
);

-- Reports of wrong words sent from the site, filed onward as GitHub issues.
create table public.reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  passage text not null check (char_length(passage) <= 200),
  shows text not null check (char_length(shows) <= 2000),
  should text not null check (char_length(should) <= 4000),
  contact text check (char_length(contact) <= 200),
  issue_url text
);

-- Row-level security: a reader sees and changes only their own rows.
alter table public.profiles enable row level security;
alter table public.marks enable row level security;
alter table public.entitlements enable row level security;
alter table public.reports enable row level security;

create policy "own profile" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "own marks" on public.marks for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "read own entitlement" on public.entitlements for select using (user_id = auth.uid());
-- reports: inserted by an edge function with rate limiting; no direct access for readers.
