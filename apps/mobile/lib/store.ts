import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import {
  createLibraryStore,
  now,
  startSong as start,
  uuid,
  type GenerateSongRequest,
  type Library,
  type Song,
  type SyncStatus,
} from '@music-creator/core';
import { api } from './api';

const KEY = 'music-creator:library:v1';

/** On-device library (AsyncStorage), synced with the account when signed in. */
export const store = createLibraryStore({
  load: () => AsyncStorage.getItem(KEY),
  save: (v) => AsyncStorage.setItem(KEY, v),
});
void store.hydrate();

export function useLibrary(): Library {
  return useSyncExternalStore(store.subscribe, store.getState);
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(store.subscribe, store.getSyncStatus);
}

export const uid = uuid;
export { now };
export const saveDraft = store.saveDraft;
export const patchSong = store.patchSong;
export const removeSong = store.removeSong;
export const saveAlbum = store.saveAlbum;
export const removeAlbum = store.removeAlbum;

/** Adds a song, starts generation and tracks it until it finishes. */
export const startSong = (req: GenerateSongRequest, extra: Partial<Song> = {}) => start(store, api, req, extra);
