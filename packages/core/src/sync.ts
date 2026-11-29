import type { SupabaseClient } from "@supabase/supabase-js";
import type { Album, Library, LyricsDraft, Song } from "./types";

/**
 * Talks to the Supabase tables in supabase/migrations for one signed-in user.
 * Row-level security limits every query to that user's rows.
 */

type Row = Record<string, unknown>;
export type ItemKind = "draft" | "song" | "album";

const TABLE: Record<ItemKind, string> = { draft: "lyrics_drafts", song: "songs", album: "albums" };
const COVER_BUCKET = "covers";
const SIGNED_URL_SECONDS = 60 * 60 * 24 * 7;

export const changedAt = (x: { updatedAt?: string; createdAt: string }) => x.updatedAt ?? x.createdAt;

// ---- row mapping -----------------------------------------------------------

function draftToRow(d: LyricsDraft): Row {
  return {
    id: d.id,
    title: d.title,
    body: d.body,
    genre: d.genre,
    mood: d.mood,
    style: d.style,
    history: d.history,
    created_at: d.createdAt,
    updated_at: d.updatedAt,
  };
}

function rowToDraft(r: Row): LyricsDraft {
  return {
    id: r.id as string,
    title: r.title as string,
    body: r.body as string,
    genre: r.genre as string,
    mood: r.mood as string,
    style: r.style as string,
    history: (r.history as LyricsDraft["history"]) ?? [],
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  };
}

function songToRow(s: Song, lib: Library): Row {
  return {
    id: s.id,
    // Only reference rows that will exist on the server.
    lyrics_id: s.lyricsId && lib.drafts.some((d) => d.id === s.lyricsId) ? s.lyricsId : null,
    parent_song_id: s.parentSongId && lib.songs.some((x) => x.id === s.parentSongId) ? s.parentSongId : null,
    derivation: s.derivation ?? null,
    title: s.title,
    lyrics: s.lyrics,
    style: s.style,
    instrumental: s.instrumental,
    status: s.status,
    provider: s.provider,
    provider_job_id: s.providerJobId ?? null,
    audio_url: s.audioUrl ?? null,
    cover_path: s.coverPath ?? null,
    duration_sec: s.durationSec ?? null,
    tags: s.tags,
    error: s.error ?? null,
    created_at: s.createdAt,
    updated_at: changedAt(s),
  };
}

function rowToSong(r: Row): Song {
  return {
    id: r.id as string,
    title: r.title as string,
    lyricsId: (r.lyrics_id as string) ?? undefined,
    lyrics: r.lyrics as string,
    style: r.style as string,
    instrumental: r.instrumental as boolean,
    status: r.status as Song["status"],
    provider: r.provider as string,
    providerJobId: (r.provider_job_id as string) ?? undefined,
    audioUrl: (r.audio_url as string) ?? undefined,
    coverPath: (r.cover_path as string) ?? undefined,
    durationSec: (r.duration_sec as number) ?? undefined,
    parentSongId: (r.parent_song_id as string) ?? undefined,
    derivation: (r.derivation as Song["derivation"]) ?? undefined,
    tags: (r.tags as string[]) ?? [],
    error: (r.error as string) ?? undefined,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  };
}

function albumToRow(a: Album): Row {
  return {
    id: a.id,
    title: a.title,
    concept: a.concept,
    cover_path: a.coverPath ?? null,
    song_ids: a.songIds,
    created_at: a.createdAt,
    updated_at: changedAt(a),
  };
}

function rowToAlbum(r: Row): Album {
  return {
    id: r.id as string,
    title: r.title as string,
    concept: r.concept as string,
    coverPath: (r.cover_path as string) ?? undefined,
    songIds: (r.song_ids as string[]) ?? [],
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  };
}

// ---- merge -----------------------------------------------------------------

function mergeList<T extends { id: string; createdAt: string; updatedAt?: string }>(local: T[], remote: T[], known: Set<string>) {
  const byId = new Map<string, T>();
  const toPush: T[] = [];
  for (const r of remote) byId.set(r.id, r);
  for (const l of local) {
    const r = byId.get(l.id);
    // It was in the account before and is gone now: deleted on another device.
    if (!r && known.has(l.id)) continue;
    if (!r || changedAt(l) > changedAt(r)) {
      // Keep local-only cover fields when the local copy wins.
      byId.set(l.id, l);
      toPush.push(l);
    } else {
      // Remote wins, but keep the device's cover image if it is the same file.
      const keep = (l as { coverPath?: string; coverUrl?: string }).coverPath === (r as { coverPath?: string }).coverPath;
      byId.set(l.id, keep ? { ...r, coverUrl: (l as { coverUrl?: string }).coverUrl, coverSyncedFrom: (l as { coverSyncedFrom?: string }).coverSyncedFrom } : r);
    }
  }
  const merged = [...byId.values()].sort((a, b) => (changedAt(b) > changedAt(a) ? 1 : -1));
  return { merged, toPush };
}

/**
 * Last-write-wins merge of the device library with the server copy.
 * Returns the merged library and the local items that are newer than the server.
 */
export function mergeLibraries(local: Library, remote: Library) {
  const deleted = new Set((local.pendingDeletes ?? []).map((d) => `${d.kind}:${d.id}`));
  const drop = <T extends { id: string }>(kind: ItemKind, xs: T[]) => xs.filter((x) => !deleted.has(`${kind}:${x.id}`));
  const known = new Set(local.syncedIds ?? []);
  const drafts = mergeList(local.drafts, drop("draft", remote.drafts), known);
  const songs = mergeList(local.songs, drop("song", remote.songs), known);
  const albums = mergeList(local.albums, drop("album", remote.albums), known);
  const remoteIds = [...remote.drafts, ...remote.songs, ...remote.albums].map((x) => x.id);
  // Albums may list songs that were deleted elsewhere.
  const songIds = new Set(songs.merged.map((s) => s.id));
  const albumsClean = albums.merged.map((a) =>
    a.songIds.every((id) => songIds.has(id)) ? a : { ...a, songIds: a.songIds.filter((id) => songIds.has(id)) },
  );
  return {
    library: {
      drafts: drafts.merged,
      songs: songs.merged,
      albums: albumsClean,
      pendingDeletes: local.pendingDeletes ?? [],
      syncedIds: remoteIds,
    },
    toPush: { drafts: drafts.toPush, songs: songs.toPush, albums: albums.toPush },
  };
}

// ---- server access -----------------------------------------------------------

function extFor(mime: string) {
  return mime.includes("svg") ? "svg" : mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
}

/** Reads an image from a data: URL (decoded directly; React Native's fetch can't) or an http(s) URL. */
export async function readImage(url: string): Promise<{ mime: string; bytes: Uint8Array }> {
  const m = url.match(/^data:([^;,]+)(;base64)?,([\s\S]*)$/);
  if (m) {
    const [, mime, b64, data] = m;
    const bin = b64 ? atob(data) : decodeURIComponent(data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) & 0xff;
    return { mime, bytes };
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Couldn't read cover image (${res.status})`);
  return { mime: res.headers.get("content-type") ?? "image/png", bytes: new Uint8Array(await res.arrayBuffer()) };
}

export class LibrarySync {
  constructor(
    private readonly client: SupabaseClient,
    readonly userId: string,
  ) {}

  /** Downloads the user's whole library, with fresh signed URLs for covers. */
  async pull(): Promise<Library> {
    const [drafts, songs, albums] = await Promise.all(
      (["draft", "song", "album"] as const).map(async (k) => {
        const { data, error } = await this.client.from(TABLE[k]).select("*");
        if (error) throw new Error(error.message);
        return data as Row[];
      }),
    );
    const lib: Library = {
      drafts: drafts.map(rowToDraft),
      songs: songs.map(rowToSong),
      albums: albums.map(rowToAlbum),
    };
    await this.signCovers([...lib.songs, ...lib.albums]);
    return lib;
  }

  private async signCovers(items: (Song | Album)[]) {
    const paths = [...new Set(items.map((i) => i.coverPath).filter((p): p is string => !!p))];
    if (!paths.length) return;
    const { data, error } = await this.client.storage.from(COVER_BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
    if (error) throw new Error(error.message);
    const urls = new Map(data.map((d) => [d.path, d.signedUrl]));
    for (const i of items) {
      const url = i.coverPath ? urls.get(i.coverPath) : undefined;
      if (url) {
        i.coverUrl = url;
        i.coverSyncedFrom = url;
      }
    }
  }

  /** Uploads a cover whose image changed since the last sync. Mutates the item's cover fields. */
  private async uploadCover(item: Song | Album, kind: "song" | "album") {
    if (!item.coverUrl || item.coverUrl === item.coverSyncedFrom) return;
    const { mime, bytes } = await readImage(item.coverUrl);
    const path = `${this.userId}/${kind}-${item.id}-${Date.now().toString(36)}.${extFor(mime)}`;
    const { error } = await this.client.storage.from(COVER_BUCKET).upload(path, bytes, { contentType: mime, upsert: true });
    if (error) throw new Error(error.message);
    const old = item.coverPath;
    item.coverPath = path;
    item.coverSyncedFrom = item.coverUrl;
    if (old) await this.client.storage.from(COVER_BUCKET).remove([old]);
  }

  /**
   * Upserts items, in an order that satisfies foreign keys (drafts, then songs
   * oldest first so parents exist, then albums). Returns the items with any new
   * cover paths so the caller can store them.
   */
  async push(items: { drafts: LyricsDraft[]; songs: Song[]; albums: Album[] }, lib: Library) {
    const songs = items.songs.map((s) => ({ ...s }));
    const albums = items.albums.map((a) => ({ ...a }));
    for (const s of songs) await this.uploadCover(s, "song");
    for (const a of albums) await this.uploadCover(a, "album");

    const upsert = async (kind: ItemKind, rows: Row[]) => {
      if (!rows.length) return;
      const { error } = await this.client.from(TABLE[kind]).upsert(rows.map((r) => ({ ...r, user_id: this.userId })));
      if (error) throw new Error(error.message);
    };
    await upsert("draft", items.drafts.map(draftToRow));
    const ordered = [...songs].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
    await upsert("song", ordered.map((s) => songToRow(s, lib)));
    await upsert("album", albums.map(albumToRow));
    return { songs, albums };
  }

  async delete(items: { kind: ItemKind; id: string }[]) {
    for (const kind of ["album", "song", "draft"] as const) {
      const ids = items.filter((i) => i.kind === kind).map((i) => i.id);
      if (!ids.length) continue;
      const q = this.client.from(TABLE[kind]).delete().in("id", ids);
      if (kind === "draft") {
        const { error } = await q;
        if (error) throw new Error(error.message);
        continue;
      }
      // Remove the deleted rows' cover files too.
      const { data, error } = await q.select("cover_path");
      if (error) throw new Error(error.message);
      const paths = (data as { cover_path: string | null }[]).map((r) => r.cover_path).filter((p): p is string => !!p);
      if (paths.length) await this.client.storage.from(COVER_BUCKET).remove(paths);
    }
  }
}
