# Music Creator

A beginner-friendly music studio for web and mobile: write lyrics with an AI co-writer, turn them into songs, generate cover art, and package songs into albums.

| | |
|---|---|
| `apps/web` | Next.js web app **and** the API (`/api/lyrics`, `/api/songs`, `/api/covers`). API keys stay on this server. |
| `apps/mobile` | Expo (iOS, Android, web) app. Talks to the web app's API. |
| `packages/core` | Shared TypeScript: types, lyrics tools (sections, syllables, rhyme scheme), presets, provider interfaces, mock providers, API client. |
| `supabase/` | Database schema with row-level security, for accounts and sync (not wired up yet). |

## Features (v1)

- **Lyrics studio**: a guided idea → genre → mood → structure flow. Claude writes a full song, adds the next section, polishes it, suggests titles, rewrites a line, and finds rhymes. The editor shows section stats, the rhyme scheme and syllable counts for each section. Drafts keep a version history.
- **Song generation**: a style builder (genre, mood, vocals, BPM, extra details), instrumental mode, **Extend** and **Cover** of finished songs, and a generation queue that shows live status.
- **Cover art & albums**: cover generation for each song, AI album concepts with a tracklist, and an album builder.
- **Library & player**: search, a persistent player, and downloads.

## Music and image providers

Suno has no official public API, so music generation runs behind the `MusicProvider` interface (`packages/core/src/providers.ts`). Today only the **mock** provider exists: it waits a few seconds and returns a royalty-free sample track, so the whole app works end to end.

To add a real provider (a Suno gateway, Udio, ElevenLabs Music, Stable Audio…), implement `MusicProvider` and register it in `apps/web/src/lib/providers.ts`, then set `MUSIC_PROVIDER`. Cover art works the same way through `ImageProvider` and `IMAGE_PROVIDER`.

## Develop

```bash
npm install
cp .env.example apps/web/.env.local   # add ANTHROPIC_API_KEY for the real co-writer
npm run dev:web                       # http://localhost:3000
npm run dev:mobile                    # Expo; set EXPO_PUBLIC_API_URL in apps/mobile/.env to your web URL
npm test && npm run typecheck && npm run lint
```

When `ANTHROPIC_API_KEY` is not set, the co-writer returns demo lyrics so the UI stays usable.

## Roadmap

1. Supabase auth and sync (the schema is ready), with audio and covers moved to Storage.
2. A real music provider and a real image provider.
3. Stems, persona/voice presets, sharing pages, and credits/billing (the `usage_events` ledger already exists).
