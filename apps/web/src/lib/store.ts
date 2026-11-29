"use client";

import { useSyncExternalStore } from "react";
import type { Album, LyricsDraft, Song } from "@music-creator/core";

/**
 * Local-first library kept in localStorage. The Supabase schema in
 * supabase/migrations mirrors these shapes so this can be swapped for synced
 * storage once accounts are added.
 */
interface Library {
  drafts: LyricsDraft[];
  songs: Song[];
  albums: Album[];
}

const KEY = "music-creator:library:v1";
const EMPTY: Library = { drafts: [], songs: [], albums: [] };
const listeners = new Set<() => void>();
let cache: Library | null = null;

function load(): Library {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache!;
}

function save(next: Library) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: keep the in-memory copy.
  }
  listeners.forEach((l) => l());
}

export const getLibrary = load;

export function update(fn: (lib: Library) => Library) {
  save(fn(load()));
}

export function useLibrary(): Library {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    load,
    () => EMPTY,
  );
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
export const now = () => new Date().toISOString();

export function upsertDraft(draft: LyricsDraft) {
  update((lib) => {
    const prev = lib.drafts.find((d) => d.id === draft.id);
    const history =
      prev && prev.body !== draft.body && prev.body.trim()
        ? [{ body: prev.body, savedAt: prev.updatedAt }, ...prev.history].slice(0, 20)
        : draft.history;
    const next = { ...draft, history, updatedAt: now() };
    return { ...lib, drafts: [next, ...lib.drafts.filter((d) => d.id !== draft.id)] };
  });
}

export function upsertSong(song: Song) {
  update((lib) => ({ ...lib, songs: [song, ...lib.songs.filter((s) => s.id !== song.id)] }));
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

export function upsertAlbum(album: Album) {
  update((lib) => ({ ...lib, albums: [album, ...lib.albums.filter((a) => a.id !== album.id)] }));
}

export function removeAlbum(id: string) {
  update((lib) => ({ ...lib, albums: lib.albums.filter((a) => a.id !== id) }));
}
