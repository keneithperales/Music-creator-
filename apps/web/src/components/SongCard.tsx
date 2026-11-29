"use client";

import type { Song } from "@music-creator/core";
import { usePlay } from "./Player";

export function Wave() {
  return (
    <span className="wave" aria-label="Generating">
      {[0, 1, 2, 3, 4].map((i) => (
        <i key={i} style={{ animationDelay: `${i * 0.12}s` }} />
      ))}
    </span>
  );
}

export function SongCard({ song, actions }: { song: Song; actions?: React.ReactNode }) {
  const play = usePlay();
  const busy = song.status === "queued" || song.status === "generating";
  return (
    <div className="panel card">
      {song.coverUrl ? <img className="cover" src={song.coverUrl} alt="" /> : <div className="cover" />}
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h3>{song.title}</h3>
        <span className={`badge ${song.status}`}>{song.derivation ?? song.status}</span>
      </div>
      <div className="muted">{song.style}</div>
      {busy && <Wave />}
      {song.error && <div className="error">{song.error}</div>}
      <div className="row">
        {song.status === "ready" && (
          <button className="btn small" onClick={() => play(song)}>
            ▶ Play
          </button>
        )}
        {actions}
      </div>
    </div>
  );
}
