-- Explicit Data API privileges. Newer Supabase projects don't grant table access to
-- the API roles by default; row-level security still limits rows to their owner.
grant select, insert, update, delete on public.lyrics_drafts, public.songs, public.albums to authenticated;
grant select on public.usage_events to authenticated;
-- The web server records usage with the secret key (service_role); guests (anon) get nothing.
grant select, insert, update, delete on public.lyrics_drafts, public.songs, public.albums, public.usage_events to service_role;
grant usage on sequence public.usage_events_id_seq to service_role;
revoke all on public.lyrics_drafts, public.songs, public.albums, public.usage_events from anon;
