"use client";

import { useSyncExternalStore } from "react";
import { createLibraryStore, now, uuid, type Library, type SyncStatus } from "@music-creator/core";

const KEY = "music-creator:library:v1";

/**
 * The device library (localStorage), synced with the account when signed in.
 * See packages/core/src/store.ts.
 */
export const store = createLibraryStore({
  load: () => window.localStorage.getItem(KEY),
  save: (v) => window.localStorage.setItem(KEY, v),
});

const EMPTY: Library = { drafts: [], songs: [], albums: [] };
const OFF: SyncStatus = { state: "off" };

export function useLibrary(): Library {
  return useSyncExternalStore(store.subscribe, store.getState, () => EMPTY);
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(store.subscribe, store.getSyncStatus, () => OFF);
}

export const uid = uuid;
export { now };
export const getLibrary = store.getState;
export const upsertDraft = store.saveDraft;
export const upsertSong = store.addSong;
export const patchSong = store.patchSong;
export const removeSong = store.removeSong;
export const upsertAlbum = store.saveAlbum;
export const removeAlbum = store.removeAlbum;
