"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { GENRES, MOODS, buildStylePrompt, type LyricsDraft, type Song } from "@music-creator/core";
import { Chips } from "@/components/Chips";
import { SongCard } from "@/components/SongCard";
import { api } from "@/lib/api";
import { startSong } from "@/lib/generate";
import { getLibrary, patchSong, useLibrary } from "@/lib/store";

const VOCALS = ["female", "male", "duet", "none"] as const;
type Vocals = (typeof VOCALS)[number];

export default function CreatePage() {
  return (
    <Suspense>
      <CreateForm />
    </Suspense>
  );
}

function CreateForm() {
  const { songs } = useLibrary();
  // A draft passed from the Write page (?draft=id).
  const draftId = useSearchParams().get("draft");
  const [initial] = useState<LyricsDraft | undefined>(() =>
    draftId ? getLibrary().drafts.find((d) => d.id === draftId) : undefined,
  );
  const [title, setTitle] = useState(initial?.title ?? "");
  const [lyrics, setLyrics] = useState(initial?.body ?? "");
  const [genre, setGenre] = useState(initial?.genre ?? "");
  const [mood, setMood] = useState(initial?.mood ?? "");
  const [vocals, setVocals] = useState<Vocals>("female");
  const [bpm, setBpm] = useState(110);
  const [extra, setExtra] = useState(initial && !initial.genre && !initial.mood ? initial.style : "");
  const [makeCover, setMakeCover] = useState(true);
  const [error, setError] = useState("");

  const instrumental = vocals === "none";
  const style = buildStylePrompt({ genre, mood, vocals, bpm, extra });

  async function generate(parent?: { song: Song; mode: "extend" | "cover" }) {
    setError("");
    if (!style) return setError("Pick at least a genre or describe the sound.");
    if (!instrumental && !lyrics.trim() && !parent) return setError("Add lyrics or choose no vocals.");
    let coverUrl: string | undefined;
    if (makeCover && !parent) {
      coverUrl = (await api.cover({ prompt: `${title} ${style}`, title: title || "Untitled", style }).catch(() => null))?.url;
    }
    const base = parent?.song;
    void startSong(
      {
        title: base ? `${base.title} (${parent.mode === "extend" ? "Extended" : "Cover"})` : title,
        lyrics: base?.lyrics ?? lyrics,
        style: parent?.mode === "cover" ? style : base?.style ?? style,
        instrumental: base?.instrumental ?? instrumental,
        parent: base?.providerJobId ? { providerJobId: base.providerJobId, mode: parent!.mode } : undefined,
      },
      { coverUrl: coverUrl ?? base?.coverUrl, parentSongId: base?.id, derivation: parent?.mode, lyricsId: undefined },
    );
  }

  const recent = songs.slice(0, 6);

  return (
    <main>
      <h1>Create</h1>
      <p className="sub">Pick a sound and generate. Each generation takes a little while, and you can keep working meanwhile.</p>
      <div className="grid two">
        <section className="panel">
          <div className="step">1 · The sound</div>
          <label>Genre</label>
          <Chips options={GENRES} value={genre} onChange={setGenre} />
          <label>Mood</label>
          <Chips options={MOODS} value={mood} onChange={setMood} />
          <label>Vocals</label>
          <Chips options={VOCALS} value={vocals} onChange={(v) => setVocals((v || "female") as Vocals)} />
          <label>Tempo: {bpm} BPM</label>
          <input type="range" min={60} max={180} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} />
          <label>Anything else? (instruments, era, vibe)</label>
          <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="warm piano, 80s drums, big chorus" />
          <div className="tip">Style sent to the generator: <strong>{style || "…"}</strong></div>
        </section>

        <section className="panel">
          <div className="step">2 · The words</div>
          <input placeholder="Song title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <label>
            Lyrics {instrumental && "(ignored for instrumentals)"} · <Link href="/write" style={{ color: "var(--accent-2)" }}>write with AI</Link>
          </label>
          <textarea style={{ minHeight: 220 }} value={lyrics} onChange={(e) => setLyrics(e.target.value)} placeholder={"[Verse 1]\n...\n\n[Chorus]\n..."} />
          <label className="row" style={{ gap: 8 }}>
            <input type="checkbox" style={{ width: "auto" }} checked={makeCover} onChange={(e) => setMakeCover(e.target.checked)} />
            Generate cover art too
          </label>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" onClick={() => generate()}>🎵 Generate song</button>
          </div>
          {error && <div className="error">{error}</div>}
        </section>
      </div>

      {recent.length > 0 && (
        <>
          <h2 style={{ marginTop: 28 }}>Recent</h2>
          <div className="grid cards">
            {recent.map((s) => (
              <SongCard
                key={s.id}
                song={s}
                actions={
                  s.status === "ready" && (
                    <>
                      <button className="btn ghost small" onClick={() => generate({ song: s, mode: "extend" })}>Extend</button>
                      <button className="btn ghost small" title="Re-make with the style above" onClick={() => generate({ song: s, mode: "cover" })}>Cover</button>
                      <button
                        className="btn ghost small"
                        onClick={async () => {
                          const c = await api.cover({ prompt: `${s.title} ${s.style} ${Date.now()}`, title: s.title });
                          patchSong(s.id, { coverUrl: c.url });
                        }}
                      >
                        New cover
                      </button>
                    </>
                  )
                }
              />
            ))}
          </div>
        </>
      )}
    </main>
  );
}
