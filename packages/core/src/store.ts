import type { MusicCreatorApi } from "./api";
import { isUuid, uuid } from "./ids";
import { LibrarySync, mergeLibraries, type ItemKind } from "./sync";
import type { Album, GenerateSongRequest, Library, LyricsDraft, Song } from "./types";

/** Where the library is saved on this device (localStorage, AsyncStorage...). */
export interface PersistAdapter {
  load(): Promise<string | null> | string | null;
  save(value: string): Promise<void> | void;
}

export type SyncState = "off" | "syncing" | "synced" | "error";
export interface SyncStatus {
  state: SyncState;
  error?: string;
  lastSyncedAt?: string;
}

const EMPTY: Library = { drafts: [], songs: [], albums: [], pendingDeletes: [] };
const PUSH_DELAY_MS = 800;
const RETRY_MS = 30_000;

export const now = () => new Date().toISOString();

/** Older builds used short random ids; the database needs UUIDs. Rewrites ids and references. */
export function migrateIds(lib: Library): Library {
  const map = new Map<string, string>();
  const fix = (id: string) => {
    if (isUuid(id)) return id;
    if (!map.has(id)) map.set(id, uuid());
    return map.get(id)!;
  };
  const ref = (id?: string) => (id ? fix(id) : id);
  return {
    ...lib,
    drafts: lib.drafts.map((d) => ({ ...d, id: fix(d.id) })),
    songs: lib.songs.map((s) => ({ ...s, id: fix(s.id), lyricsId: ref(s.lyricsId), parentSongId: ref(s.parentSongId) })),
    albums: lib.albums.map((a) => ({ ...a, id: fix(a.id), songIds: a.songIds.map(fix) })),
    pendingDeletes: (lib.pendingDeletes ?? []).filter((d) => isUuid(d.id)),
  };
}

/**
 * The on-device library shared by web and mobile. Works signed out; when a
 * LibrarySync is connected it merges with the account and pushes every change.
 */
export function createLibraryStore(persist: PersistAdapter) {
  let state: Library = EMPTY;
  let status: SyncStatus = { state: "off" };
  let sync: LibrarySync | null = null;
  let hydrated: Promise<void> | null = null;
  const dirty = new Map<string, { kind: ItemKind; id: string }>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let flushing: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const emit = () => listeners.forEach((l) => l());
  const write = () => {
    try {
      void Promise.resolve(persist.save(JSON.stringify(state))).catch(() => {});
    } catch {
      // Storage blocked or full: keep the in-memory copy.
    }
  };
  const setStatus = (s: SyncStatus) => {
    status = s;
    emit();
  };

  function set(next: Library, changed: { kind: ItemKind; id: string }[] = []) {
    state = next;
    write();
    emit();
    if (sync) {
      for (const c of changed) dirty.set(`${c.kind}:${c.id}`, c);
      schedule(PUSH_DELAY_MS);
    }
  }

  function schedule(ms: number) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void flush(), ms);
  }

  /** Pushes changed items and pending deletes to the server. */
  async function flush(): Promise<void> {
    if (!sync) return;
    if (flushing) return flushing.then(() => (dirty.size || state.pendingDeletes?.length ? flush() : undefined));
    const s = sync;
    const batch = [...dirty.values()];
    dirty.clear();
    const deletes = [...(state.pendingDeletes ?? [])];
    if (!batch.length && !deletes.length) return;
    flushing = (async () => {
      setStatus({ ...status, state: "syncing" });
      try {
        const pick = <T extends { id: string }>(kind: ItemKind, xs: T[]) =>
          xs.filter((x) => batch.some((b) => b.kind === kind && b.id === x.id));
        const pushed = await s.push(
          { drafts: pick("draft", state.drafts), songs: pick("song", state.songs), albums: pick("album", state.albums) },
          state,
        );
        await s.delete(deletes);
        if (sync !== s) return;
        applyCoverFields(pushed);
        const done = new Set(deletes.map((d) => `${d.kind}:${d.id}`));
        const pushedIds = batch.map((b) => b.id);
        const deletedIds = new Set(deletes.map((d) => d.id));
        state = {
          ...state,
          pendingDeletes: (state.pendingDeletes ?? []).filter((d) => !done.has(`${d.kind}:${d.id}`)),
          syncedIds: [...new Set([...(state.syncedIds ?? []), ...pushedIds])].filter((id) => !deletedIds.has(id)),
        };
        write();
        setStatus({ state: "synced", lastSyncedAt: now() });
      } catch (err) {
        for (const b of batch) dirty.set(`${b.kind}:${b.id}`, b);
        setStatus({ ...status, state: "error", error: err instanceof Error ? err.message : "Sync failed" });
        schedule(RETRY_MS);
      } finally {
        flushing = null;
      }
    })();
    return flushing;
  }

  /** Stores Storage paths learned while uploading covers, without marking items dirty again. */
  function applyCoverFields(pushed: { songs: Song[]; albums: Album[] }) {
    const cover = <T extends Song | Album>(xs: T[], from: T[]) =>
      xs.map((x) => {
        const p = from.find((f) => f.id === x.id);
        // Only if the cover hasn't changed again since the upload started.
        return p && x.coverUrl === p.coverSyncedFrom ? { ...x, coverPath: p.coverPath, coverSyncedFrom: p.coverSyncedFrom } : x;
      });
    state = { ...state, songs: cover(state.songs, pushed.songs), albums: cover(state.albums, pushed.albums) };
  }

  const store = {
    getState: () => state,
    getSyncStatus: () => status,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },

    /** Loads the saved library once. Safe to call many times. */
    hydrate(): Promise<void> {
      hydrated ??= (async () => {
        try {
          const raw = await persist.load();
          if (raw) {
            const loaded = migrateIds({ ...EMPTY, ...JSON.parse(raw) });
            // Keep anything created before hydration finished.
            state = { ...loaded, ...mergeLibraries(loaded, state).library };
            write();
            emit();
          }
        } catch {
          // Corrupt or unavailable storage: start empty.
        }
      })();
      return hydrated;
    },

    saveDraft(draft: LyricsDraft) {
      const prev = state.drafts.find((d) => d.id === draft.id);
      const history =
        prev && prev.body !== draft.body && prev.body.trim()
          ? [{ body: prev.body, savedAt: prev.updatedAt }, ...prev.history].slice(0, 20)
          : draft.history;
      const next = { ...draft, history, updatedAt: now() };
      set({ ...state, drafts: [next, ...state.drafts.filter((d) => d.id !== draft.id)] }, [{ kind: "draft", id: draft.id }]);
    },

    addSong(song: Song) {
      set({ ...state, songs: [{ ...song, updatedAt: now() }, ...state.songs.filter((s) => s.id !== song.id)] }, [
        { kind: "song", id: song.id },
      ]);
    },

    patchSong(id: string, patch: Partial<Song>) {
      set(
        { ...state, songs: state.songs.map((s) => (s.id === id ? { ...s, ...patch, updatedAt: now() } : s)) },
        [{ kind: "song", id }],
      );
    },

    removeSong(id: string) {
      const touched = state.albums.filter((a) => a.songIds.includes(id));
      set(
        {
          ...state,
          songs: state.songs.filter((s) => s.id !== id),
          albums: state.albums.map((a) => (a.songIds.includes(id) ? { ...a, songIds: a.songIds.filter((x) => x !== id), updatedAt: now() } : a)),
          pendingDeletes: sync ? [...(state.pendingDeletes ?? []), { kind: "song", id }] : state.pendingDeletes,
        },
        touched.map((a) => ({ kind: "album" as const, id: a.id })),
      );
    },

    saveAlbum(album: Album) {
      set({ ...state, albums: [{ ...album, updatedAt: now() }, ...state.albums.filter((a) => a.id !== album.id)] }, [
        { kind: "album", id: album.id },
      ]);
    },

    removeAlbum(id: string) {
      set({
        ...state,
        albums: state.albums.filter((a) => a.id !== id),
        pendingDeletes: sync ? [...(state.pendingDeletes ?? []), { kind: "album", id }] : state.pendingDeletes,
      });
    },

    removeDraft(id: string) {
      set({
        ...state,
        drafts: state.drafts.filter((d) => d.id !== id),
        pendingDeletes: sync ? [...(state.pendingDeletes ?? []), { kind: "draft", id }] : state.pendingDeletes,
      });
    },

    /** Signs this device into an account: merges both libraries and uploads what's missing. */
    async connect(next: LibrarySync) {
      await store.hydrate();
      sync = next;
      setStatus({ state: "syncing" });
      try {
        const remote = await next.pull();
        if (sync !== next) return;
        const { library, toPush } = mergeLibraries(state, remote);
        state = library;
        write();
        emit();
        for (const d of toPush.drafts) dirty.set(`draft:${d.id}`, { kind: "draft", id: d.id });
        for (const s of toPush.songs) dirty.set(`song:${s.id}`, { kind: "song", id: s.id });
        for (const a of toPush.albums) dirty.set(`album:${a.id}`, { kind: "album", id: a.id });
        if (dirty.size || state.pendingDeletes?.length) await flush();
        else setStatus({ state: "synced", lastSyncedAt: now() });
      } catch (err) {
        setStatus({ state: "error", error: err instanceof Error ? err.message : "Sync failed" });
        schedule(RETRY_MS);
      }
    },

    /** Pulls and merges again, e.g. when the app returns to the foreground. */
    async syncNow() {
      if (sync) await store.connect(sync);
    },

    /**
     * Stops syncing. With clearLocal, uploads pending changes first and then
     * removes the library from this device (it stays in the account).
     */
    async disconnect({ clearLocal = false } = {}) {
      if (timer) clearTimeout(timer);
      if (clearLocal) await flush().catch(() => {});
      sync = null;
      dirty.clear();
      if (clearLocal) state = EMPTY;
      else state = { ...state, syncedIds: [] };
      write();
      setStatus({ state: "off" });
    },
  };
  return store;
}

export type LibraryStore = ReturnType<typeof createLibraryStore>;

/** Adds a song, starts generation and tracks it until it finishes. */
export async function startSong(
  store: LibraryStore,
  api: MusicCreatorApi,
  req: GenerateSongRequest,
  extra: Partial<Song> = {},
): Promise<string> {
  const id = uuid();
  store.addSong({
    id,
    title: req.title || "Untitled",
    lyrics: req.lyrics,
    style: req.style,
    instrumental: Boolean(req.instrumental),
    status: "queued",
    provider: "",
    tags: [],
    createdAt: now(),
    ...extra,
  });
  try {
    const job = await api.generateSong(req);
    store.patchSong(id, { status: job.status, provider: job.provider, providerJobId: job.jobId });
    const done = await api.waitForSong(job.jobId, {
      onTick: (j) => {
        if (store.getState().songs.find((s) => s.id === id)?.status !== j.status) store.patchSong(id, { status: j.status });
      },
    });
    store.patchSong(id, { status: done.status, audioUrl: done.audioUrl, durationSec: done.durationSec, error: done.error });
  } catch (err) {
    store.patchSong(id, { status: "failed", error: err instanceof Error ? err.message : "Failed" });
  }
  return id;
}
