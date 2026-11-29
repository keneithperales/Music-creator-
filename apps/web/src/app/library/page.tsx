"use client";

import Link from "next/link";
import { useState } from "react";
import { SongCard } from "@/components/SongCard";
import { removeSong, useLibrary } from "@/lib/store";

export default function LibraryPage() {
  const { songs } = useLibrary();
  const [q, setQ] = useState("");
  const filtered = songs.filter((s) => `${s.title} ${s.style}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <main>
      <h1>Library</h1>
      <p className="sub">Every song you have generated. Play, download, or remove.</p>
      <input placeholder="Search by title or style" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 16 }} />
      {songs.length === 0 ? (
        <div className="panel">
          No songs yet. <Link href="/create" style={{ color: "var(--accent-2)" }}>Create your first one →</Link>
        </div>
      ) : (
        <div className="grid cards">
          {filtered.map((s) => (
            <SongCard
              key={s.id}
              song={s}
              actions={
                <>
                  {s.audioUrl && (
                    <a className="btn ghost small" href={s.audioUrl} download={`${s.title}.mp3`}>Download</a>
                  )}
                  <button className="btn ghost small" onClick={() => confirm(`Delete “${s.title}”?`) && removeSong(s.id)}>Delete</button>
                </>
              }
            />
          ))}
        </div>
      )}
    </main>
  );
}
