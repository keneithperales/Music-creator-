"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { Song } from "@music-creator/core";

const PlayerContext = createContext<(song: Song) => void>(() => {});

export const usePlay = () => useContext(PlayerContext);

/** Persistent bottom player shared by every page. */
export function PlayerProvider({ children }: { children: ReactNode }) {
  const [song, setSong] = useState<Song | null>(null);
  return (
    <PlayerContext.Provider value={setSong}>
      {children}
      {song?.audioUrl && (
        <div className="player">
          <div className="inner">
            {song.coverUrl && <img src={song.coverUrl} alt="" />}
            <div style={{ minWidth: 120 }}>
              <div style={{ fontWeight: 600 }}>{song.title}</div>
              <div className="muted">{song.style}</div>
            </div>
            <audio key={song.id} src={song.audioUrl} controls autoPlay />
            <a className="btn ghost small" href={song.audioUrl} download={`${song.title}.mp3`}>
              Download
            </a>
          </div>
        </div>
      )}
    </PlayerContext.Provider>
  );
}
