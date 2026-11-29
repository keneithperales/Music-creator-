# Music Creator

A beginner-friendly music studio for web and mobile: write lyrics with an AI co-writer, turn them into songs, generate cover art, and package songs into albums.

| | |
|---|---|
| `apps/web` | Next.js web app **and** the API (`/api/lyrics`, `/api/songs`, `/api/covers`). API keys stay on this server. |
| `apps/mobile` | Expo (iOS, Android, web) app. Talks to the web app's API. |
| `packages/core` | Shared TypeScript: types, lyrics tools (sections, syllables, rhyme scheme), presets, provider interfaces, mock providers, API client. |
| `supabase/` | Database schema (row-level security, private Storage buckets), local config and the sign-in email template. |

## Features (v1)

- **Lyrics studio**: a guided idea → genre → mood → structure flow. Claude writes a full song, adds the next section, polishes it, suggests titles, rewrites a line, and finds rhymes. The editor shows section stats, the rhyme scheme and syllable counts for each section. Drafts keep a version history.
- **Song generation**: a style builder (genre, mood, vocals, BPM, extra details), instrumental mode, **Extend** and **Cover** of finished songs, and a generation queue that shows live status.
- **Cover art & albums**: cover generation for each song, AI album concepts with a tracklist, and an album builder.
- **Library & player**: search, a persistent player, and downloads.
- **Accounts & sync**: sign in with a 6-digit email code (no passwords). Guests can use everything on one device; signing in uploads that library and keeps every device in sync, covers included.

## Music and image providers

Suno has no official public API, so music generation runs behind the `MusicProvider` interface (`packages/core/src/providers.ts`). Today only the **mock** provider exists: it waits a few seconds and returns a royalty-free sample track, so the whole app works end to end.

To add a real provider (a Suno gateway, Udio, ElevenLabs Music, Stable Audio…), implement `MusicProvider` and register it in `apps/web/src/lib/providers.ts`, then set `MUSIC_PROVIDER`. Cover art works the same way through `ImageProvider` and `IMAGE_PROVIDER`.

## Accounts & sync

The library is local-first: it lives on the device (localStorage / AsyncStorage) and works signed out. When someone signs in, `packages/core/src/store.ts` merges the device library with the account. Each item keeps the newer copy (last write wins on `updatedAt`), then every later change is pushed within about a second. Deletes are queued until the server confirms them, and items deleted on another device are not re-uploaded. Cover images go to the private `covers` Storage bucket and are shown with signed URLs. Signing out uploads anything pending, then clears the device.

The API routes accept the user's access token. With `SUPABASE_SECRET_KEY` set they record usage in `usage_events` (the future credits ledger). With `AI_REQUIRES_SIGN_IN=true`, guests can't use the AI features.

### Local Supabase (needs Docker)

```bash
npm run db:start        # prints the URL and keys; applies supabase/migrations
npm run test:sync       # unit tests + two-device sync tests against the local stack
```

Sign-in emails are caught by Mailpit at http://127.0.0.1:54324. `test:sync` reads the keys from the running local stack.

### Hosted project

1. Create a project at supabase.com, then link it and push the schema: `npx supabase link --project-ref <ref>` and `npx supabase db push`.
2. **Authentication → Emails**: set the **Magic Link** and **Confirm signup** templates to the content of `supabase/templates/sign_in_code.html` (it shows `{{ .Token }}`). Without this, users get a link instead of a code.
3. Add an SMTP provider (Authentication → Emails → SMTP). The built-in sender is heavily rate-limited.
4. Copy the project URL and publishable key into `NEXT_PUBLIC_SUPABASE_*` (web) and `EXPO_PUBLIC_SUPABASE_*` (mobile), and the secret key into `SUPABASE_SECRET_KEY` on the web server only.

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

1. A real music provider (copying finished audio into the `audio` bucket) and a real image provider.
2. Sign in with Google/Apple.
3. Stems, persona/voice presets, sharing pages, and credits/billing (the `usage_events` ledger already exists).
