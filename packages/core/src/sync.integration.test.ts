/**
 * Runs against a real Supabase (local stack: `npx supabase start`), skipped otherwise.
 *   SUPABASE_TEST_URL=http://127.0.0.1:54321 SUPABASE_TEST_PUBLISHABLE_KEY=... SUPABASE_TEST_SECRET_KEY=... npm test
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MockImageProvider } from "./providers";
import { createLibraryStore, now, type LibraryStore } from "./store";
import { LibrarySync } from "./sync";
import { uuid } from "./ids";

const URL = process.env.SUPABASE_TEST_URL;
const PUB = process.env.SUPABASE_TEST_PUBLISHABLE_KEY ?? "";
const SECRET = process.env.SUPABASE_TEST_SECRET_KEY ?? "";

function memory() {
  let v: string | null = null;
  return { load: () => v, save: (s: string) => void (v = s), peek: () => v };
}

const createdUsers = new Set<string>();
const admin = () => createClient(URL!, SECRET, { auth: { persistSession: false } });

async function signedInClient(email: string): Promise<{ client: SupabaseClient; userId: string }> {
  const password = `test-${Math.random().toString(36).slice(2)}-Aa1!`;
  const { data: created } = await admin().auth.admin.createUser({ email, password, email_confirm: true });
  if (created.user) createdUsers.add(created.user.id);
  else {
    // Second "device" for the same account: reset the password so it can sign in too.
    const { data } = await admin().auth.admin.listUsers();
    const u = data.users.find((x) => x.email === email)!;
    await admin().auth.admin.updateUserById(u.id, { password });
  }
  const client = createClient(URL!, PUB, { auth: { persistSession: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { client, userId: data.user.id };
}

const until = async (fn: () => boolean, ms = 20_000) => {
  const start = Date.now();
  while (!fn()) {
    if (Date.now() - start > ms) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 50));
  }
};
const synced = (s: LibraryStore) => until(() => s.getSyncStatus().state === "synced");

/** Removes the test users, their files and (by cascade) their rows, so a real project stays clean. */
afterAll(async () => {
  if (!URL) return;
  const a = admin();
  for (const id of createdUsers) {
    for (const bucket of ["covers", "audio"]) {
      const { data } = await a.storage.from(bucket).list(id);
      if (data?.length) await a.storage.from(bucket).remove(data.map((f) => `${id}/${f.name}`));
    }
    const { error } = await a.auth.admin.deleteUser(id);
    if (error) throw new Error(`cleanup failed for ${id}: ${error.message}`);
  }
}, 60_000);

// Generous limits: a hosted project can be far away.
describe.skipIf(!URL)("sync with Supabase", { timeout: 60_000 }, () => {
  const email = `sync-${Date.now()}@example.com`;
  let a: { client: SupabaseClient; userId: string };
  let b: { client: SupabaseClient; userId: string };

  beforeAll(async () => {
    a = await signedInClient(email);
    b = await signedInClient(email); // same account, second device
  }, 60_000);

  it("uploads a guest library on sign-in and syncs edits and deletes across devices", async () => {
    const cover = (await new MockImageProvider().generateCover({ prompt: "x", title: "Night" })).url;

    // Device A: made things as a guest, with a legacy (pre-UUID) id.
    const pa = memory();
    pa.save(
      JSON.stringify({
        drafts: [{ id: "legacy1", title: "Draft", body: "[Verse]\nhi", genre: "Pop", mood: "", style: "", createdAt: now(), updatedAt: now(), history: [] }],
        songs: [],
        albums: [],
      }),
    );
    const A = createLibraryStore(pa);
    await A.hydrate();
    const songId = uuid();
    A.addSong({ id: songId, title: "Song", lyrics: "la", style: "pop", instrumental: false, status: "ready", provider: "mock", audioUrl: "https://x/a.mp3", coverUrl: cover, tags: [], createdAt: now() });
    const albumId = uuid();
    A.saveAlbum({ id: albumId, title: "Album", concept: "c", coverUrl: cover, songIds: [songId], createdAt: now() });

    await A.connect(new LibrarySync(a.client, a.userId));
    await synced(A);
    const songA = A.getState().songs[0];
    expect(songA.coverPath).toMatch(new RegExp(`^${a.userId}/song-${songId}-`));
    expect(A.getState().drafts[0].id).toMatch(/^[0-9a-f-]{36}$/);

    // Device B: signs in to the same account and gets everything, with viewable covers.
    const B = createLibraryStore(memory());
    await B.connect(new LibrarySync(b.client, b.userId));
    await synced(B);
    const lib = B.getState();
    expect(lib.drafts.map((d) => d.title)).toEqual(["Draft"]);
    expect(lib.songs[0]).toMatchObject({ id: songId, title: "Song", audioUrl: "https://x/a.mp3" });
    expect(lib.albums[0].songIds).toEqual([songId]);
    const img = await fetch(lib.songs[0].coverUrl!);
    expect(img.ok).toBe(true);
    expect(await img.text()).toContain("<svg");

    // B renames the song; A sees it after syncing.
    await new Promise((r) => setTimeout(r, 10));
    B.patchSong(songId, { title: "Renamed" });
    await until(() => B.getSyncStatus().state === "syncing" || B.getSyncStatus().state === "synced");
    await new Promise((r) => setTimeout(r, 1200));
    await synced(B);
    await A.syncNow();
    expect(A.getState().songs[0].title).toBe("Renamed");
    // The cover wasn't re-uploaded just because B received a signed URL.
    expect(A.getState().songs[0].coverPath).toBe(songA.coverPath);

    // A deletes the song; B drops it (and from the album) instead of re-uploading it.
    A.removeSong(songId);
    await new Promise((r) => setTimeout(r, 1200));
    await synced(A);
    await B.syncNow();
    expect(B.getState().songs).toHaveLength(0);
    expect(B.getState().albums[0].songIds).toEqual([]);
    const { data } = await b.client.from("songs").select("id");
    expect(data).toEqual([]);
    const { data: files } = await a.client.storage.from("covers").list(a.userId);
    expect(files?.map((f) => f.name).filter((n) => n.startsWith("song-"))).toEqual([]);

    // Signing out with clearLocal empties the device; the account keeps the rest.
    await A.disconnect({ clearLocal: true });
    expect(A.getState().drafts).toHaveLength(0);
    const { data: drafts } = await a.client.from("lyrics_drafts").select("id");
    expect(drafts).toHaveLength(1);
  });

  it("keeps each account's library private", async () => {
    const other = await signedInClient(`other-${Date.now()}@example.com`);
    const { data: rows } = await other.client.from("lyrics_drafts").select("id");
    expect(rows).toEqual([]);
    const { data: files } = await other.client.storage.from("covers").list(a.userId);
    expect(files ?? []).toEqual([]);
    const { error } = await other.client.from("songs").insert({ title: "x", style: "y", user_id: a.userId });
    expect(error).not.toBeNull();
  });
});
