"use client";

import { startSong as start, type GenerateSongRequest, type Song } from "@music-creator/core";
import { api } from "./api";
import { store } from "./store";

/** Creates a song in the library, starts generation and keeps its status updated. */
export const startSong = (req: GenerateSongRequest, extra: Partial<Song> = {}) => start(store, api, req, extra);
