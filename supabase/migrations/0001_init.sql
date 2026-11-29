-- Music Creator schema. Mirrors the local-first library in packages/core/src/types.ts
-- so the apps can move from on-device storage to synced accounts.
-- Apply with: supabase db push   (or paste into the Supabase SQL editor)

create table public.lyrics_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null default '',
  body text not null default '',
  genre text not null default '',
  mood text not null default '',
  style text not null default '',
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create type public.song_status as enum ('queued', 'generating', 'ready', 'failed');

create table public.songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  lyrics_id uuid references public.lyrics_drafts (id) on delete set null,
  parent_song_id uuid references public.songs (id) on delete set null,
  derivation text check (derivation in ('extend', 'cover')),
  title text not null,
  lyrics text not null default '',
  style text not null,
  instrumental boolean not null default false,
  status public.song_status not null default 'queued',
  provider text not null default '',
  provider_job_id text,
  audio_path text,   -- object path in the "audio" storage bucket
  cover_path text,   -- object path in the "covers" storage bucket
  duration_sec int,
  tags text[] not null default '{}',
  error text,
  created_at timestamptz not null default now()
);

create table public.albums (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null,
  concept text not null default '',
  cover_path text,
  created_at timestamptz not null default now()
);

create table public.album_tracks (
  album_id uuid not null references public.albums (id) on delete cascade,
  song_id uuid not null references public.songs (id) on delete cascade,
  position int not null,
  primary key (album_id, song_id)
);

-- Usage ledger: lets billing/credits be added later without a schema change.
create table public.usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('lyrics', 'song', 'cover')),
  credits int not null default 0,
  created_at timestamptz not null default now()
);

create index on public.songs (user_id, created_at desc);
create index on public.lyrics_drafts (user_id, updated_at desc);
create index on public.albums (user_id, created_at desc);
create index on public.usage_events (user_id, created_at desc);

-- Row level security: users only see their own rows.
alter table public.lyrics_drafts enable row level security;
alter table public.songs enable row level security;
alter table public.albums enable row level security;
alter table public.album_tracks enable row level security;
alter table public.usage_events enable row level security;

create policy "own drafts" on public.lyrics_drafts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own songs" on public.songs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own albums" on public.albums for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own album tracks" on public.album_tracks for all
  using (exists (select 1 from public.albums a where a.id = album_id and a.user_id = auth.uid()))
  with check (exists (select 1 from public.albums a where a.id = album_id and a.user_id = auth.uid()));
-- Usage is written by the server (service role) and only readable by the user.
create policy "read own usage" on public.usage_events for select using (user_id = auth.uid());

-- Private storage buckets; files live under <user_id>/...
insert into storage.buckets (id, name, public) values ('audio', 'audio', false), ('covers', 'covers', false);
create policy "own audio" on storage.objects for all
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'audio' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own covers" on storage.objects for all
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);
