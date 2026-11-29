import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import type { Album, GenerateSongRequest, LyricsDraft, Song } from '@music-creator/core';
import { api } from './api';

/** On-device library, same shape as the web app's, persisted with AsyncStorage. */
interface Library {
  drafts: LyricsDraft[];
  songs: Song[];
  albums: Album[];
}

const KEY = 'music-creator:library:v1';
let state: Library = { drafts: [], songs: [], albums: [] };
const listeners = new Set<() => void>();

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) {
      state = { ...state, ...JSON.parse(raw) };
      listeners.forEach((l) => l());
    }
  })
  .catch(() => {});

function update(fn: (lib: Library) => Library) {
  state = fn(state);
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
}

export function useLibrary(): Library {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
export const now = () => new Date().toISOString();

export function saveDraft(draft: LyricsDraft) {
  update((lib) => ({ ...lib, drafts: [{ ...draft, updatedAt: now() }, ...lib.drafts.filter((d) => d.id !== draft.id)] }));
}

export function patchSong(id: string, patch: Partial<Song>) {
  update((lib) => ({ ...lib, songs: lib.songs.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
}

export function removeSong(id: string) {
  update((lib) => ({
    ...lib,
    songs: lib.songs.filter((s) => s.id !== id),
    albums: lib.albums.map((a) => ({ ...a, songIds: a.songIds.filter((x) => x !== id) })),
  }));
}

export function saveAlbum(album: Album) {
  update((lib) => ({ ...lib, albums: [album, ...lib.albums.filter((a) => a.id !== album.id)] }));
}

export function removeAlbum(id: string) {
  update((lib) => ({ ...lib, albums: lib.albums.filter((a) => a.id !== id) }));
}

/** Adds a song to the library, starts generation and tracks it until done. */
export async function startSong(req: GenerateSongRequest, extra: Partial<Song> = {}) {
  const id = uid();
  update((lib) => ({
    ...lib,
    songs: [
      {
        id,
        title: req.title || 'Untitled',
        lyrics: req.lyrics,
        style: req.style,
        instrumental: Boolean(req.instrumental),
        status: 'queued',
        provider: '',
        tags: [],
        createdAt: now(),
        ...extra,
      },
      ...lib.songs,
    ],
  }));
  try {
    const job = await api.generateSong(req);
    patchSong(id, { status: job.status, provider: job.provider, providerJobId: job.jobId });
    const done = await api.waitForSong(job.jobId, { onTick: (j) => patchSong(id, { status: j.status }) });
    patchSong(id, { status: done.status, audioUrl: done.audioUrl, durationSec: done.durationSec, error: done.error });
  } catch (err) {
    patchSong(id, { status: 'failed', error: err instanceof Error ? err.message : 'Failed' });
  }
}
