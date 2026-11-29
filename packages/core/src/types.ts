/** Shared domain types used by the web app, the mobile app and the API routes. */

export type SectionKind =
  | "intro"
  | "verse"
  | "pre-chorus"
  | "chorus"
  | "bridge"
  | "outro"
  | "hook"
  | "instrumental";

export interface LyricSection {
  kind: SectionKind;
  /** Label as written in the lyrics, e.g. "Verse 2". */
  label: string;
  lines: string[];
}

export interface LyricsDraft {
  id: string;
  title: string;
  /** Full lyrics with structure tags like [Verse], [Chorus]. */
  body: string;
  genre: string;
  mood: string;
  /** Free-text style prompt sent to the music provider. */
  style: string;
  createdAt: string;
  updatedAt: string;
  /** Previous bodies, newest first, for undo / version history. */
  history: { body: string; savedAt: string }[];
}

export type SongStatus = "queued" | "generating" | "ready" | "failed";

export interface Song {
  id: string;
  title: string;
  lyricsId?: string;
  lyrics: string;
  style: string;
  instrumental: boolean;
  status: SongStatus;
  /** Provider that produced the audio, e.g. "mock". */
  provider: string;
  providerJobId?: string;
  audioUrl?: string;
  coverUrl?: string;
  /** Sync bookkeeping: where the cover lives in Storage, and which coverUrl was uploaded. */
  coverPath?: string;
  coverSyncedFrom?: string;
  durationSec?: number;
  /** Set when the song was made by extending or covering another song. */
  parentSongId?: string;
  derivation?: "extend" | "cover";
  tags: string[];
  error?: string;
  createdAt: string;
  /** Last local change; sync keeps the newest copy of each item. */
  updatedAt?: string;
}

export interface Album {
  id: string;
  title: string;
  concept: string;
  coverUrl?: string;
  coverPath?: string;
  coverSyncedFrom?: string;
  songIds: string[];
  createdAt: string;
  updatedAt?: string;
}

/** Everything a person has made. Stored on the device and synced when signed in. */
export interface Library {
  drafts: LyricsDraft[];
  songs: Song[];
  albums: Album[];
  /** Ids deleted locally but not yet deleted on the server. */
  pendingDeletes?: { kind: "draft" | "song" | "album"; id: string }[];
  /** Ids known to exist in the account, so items deleted on another device aren't re-uploaded. */
  syncedIds?: string[];
}

/** What the client asks for when generating a song. */
export interface GenerateSongRequest {
  title: string;
  lyrics: string;
  style: string;
  instrumental?: boolean;
  /** Extend or cover an existing song produced by the same provider. */
  parent?: { providerJobId: string; mode: "extend" | "cover"; continueAtSec?: number };
}

export interface GenerationJob {
  jobId: string;
  status: SongStatus;
  audioUrl?: string;
  durationSec?: number;
  error?: string;
}

export interface GenerateCoverRequest {
  prompt: string;
  /** Text to render on the cover, e.g. the album title. */
  title?: string;
  style?: string;
}

export interface CoverResult {
  /** A URL or data: URL for the image. */
  url: string;
  provider: string;
}
