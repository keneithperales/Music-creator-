"use client";

import type { GenerateSongRequest, Song } from "@music-creator/core";
import { api } from "./api";
import { now, patchSong, uid, upsertSong } from "./store";

/** Creates a song in the library, starts generation and keeps its status updated. */
export async function startSong(
  req: GenerateSongRequest,
  extra: Partial<Song> = {},
): Promise<string> {
  const id = uid();
  upsertSong({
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
    patchSong(id, { status: job.status, provider: job.provider, providerJobId: job.jobId });
    const done = await api.waitForSong(job.jobId, {
      onTick: (j) => patchSong(id, { status: j.status }),
    });
    patchSong(id, {
      status: done.status,
      audioUrl: done.audioUrl,
      durationSec: done.durationSec,
      error: done.error,
    });
  } catch (err) {
    patchSong(id, { status: "failed", error: err instanceof Error ? err.message : "Failed" });
  }
  return id;
}
