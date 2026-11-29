"use client";

import { useState } from "react";
import { COVER_STYLES, GENRES, type Album } from "@music-creator/core";
import { Chips } from "@/components/Chips";
import { usePlay } from "@/components/Player";
import { api } from "@/lib/api";
import { now, removeAlbum, uid, upsertAlbum, useLibrary } from "@/lib/store";

export default function AlbumsPage() {
  const { albums, songs } = useLibrary();
  const play = usePlay();
  const [idea, setIdea] = useState("");
  const [genre, setGenre] = useState("");
  const [coverStyle, setCoverStyle] = useState<string>(COVER_STYLES[0]);
  const [draft, setDraft] = useState<Album | null>(null);
  const [tracklist, setTracklist] = useState<string[]>([]);
  const [tip, setTip] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function concept() {
    setBusy(true);
    setError("");
    try {
      const res = await api.lyrics({ action: "album-concept", idea, genre });
      const title = res.title ?? "Untitled Album";
      const cover = await api.cover({ prompt: `${title} ${res.concept ?? idea} ${res.style ?? ""}`, title, style: coverStyle });
      setDraft({ id: uid(), title, concept: res.concept ?? idea, coverUrl: cover.url, songIds: [], createdAt: now() });
      setTracklist(res.tracklist ?? []);
      setTip(res.tip ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function recover(album: Album) {
    const c = await api.cover({ prompt: `${album.title} ${album.concept} ${Date.now()}`, title: album.title, style: coverStyle });
    const next = { ...album, coverUrl: c.url };
    if (draft?.id === album.id) setDraft(next);
    else upsertAlbum(next);
  }

  const readySongs = songs.filter((s) => s.status === "ready");

  return (
    <main>
      <h1>Albums</h1>
      <p className="sub">Let AI pitch an album concept and cover, then add your songs.</p>

      <div className="grid two">
        <section className="panel">
          <div className="step">1 · Concept</div>
          <textarea style={{ minHeight: 90 }} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="e.g. A breakup album that ends on a hopeful note" />
          <label>Genre</label>
          <Chips options={GENRES} value={genre} onChange={setGenre} />
          <label>Cover style</label>
          <Chips options={COVER_STYLES} value={coverStyle} onChange={(v) => setCoverStyle(v || COVER_STYLES[0])} />
          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn" disabled={busy} onClick={concept}>{busy ? "Dreaming…" : "✨ Pitch me an album"}</button>
          </div>
          {error && <div className="error">{error}</div>}
          {tip && <div className="tip">💡 {tip}</div>}
        </section>

        {draft && (
          <section className="panel card">
            <img className="cover" src={draft.coverUrl} alt="" />
            <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            <textarea style={{ minHeight: 80, fontFamily: "inherit" }} value={draft.concept} onChange={(e) => setDraft({ ...draft, concept: e.target.value })} />
            {tracklist.length > 0 && (
              <div className="muted">Suggested tracks: {tracklist.join(" · ")}</div>
            )}
            <label>Add songs</label>
            <div className="chips">
              {readySongs.length === 0 && <span className="muted">Generate songs first in Create.</span>}
              {readySongs.map((s) => {
                const on = draft.songIds.includes(s.id);
                return (
                  <button key={s.id} className={`chip ${on ? "on" : ""}`} onClick={() => setDraft({ ...draft, songIds: on ? draft.songIds.filter((x) => x !== s.id) : [...draft.songIds, s.id] })}>
                    {s.title}
                  </button>
                );
              })}
            </div>
            <div className="row">
              <button className="btn ghost" onClick={() => recover(draft)}>New cover</button>
              <button className="btn" onClick={() => { upsertAlbum(draft); setDraft(null); }}>Save album</button>
            </div>
          </section>
        )}
      </div>

      {albums.length > 0 && (
        <>
          <h2 style={{ marginTop: 28 }}>Your albums</h2>
          <div className="grid cards">
            {albums.map((a) => {
              const tracks = a.songIds.map((id) => songs.find((s) => s.id === id)).filter((s) => s !== undefined);
              return (
                <div key={a.id} className="panel card">
                  <img className="cover" src={a.coverUrl} alt="" />
                  <h3>{a.title}</h3>
                  <div className="muted">{a.concept}</div>
                  <ol className="muted" style={{ paddingLeft: 18, margin: 0 }}>
                    {tracks.map((t) => (
                      <li key={t.id}>
                        <button className="chip" style={{ margin: "2px 0" }} onClick={() => play({ ...t, coverUrl: t.coverUrl ?? a.coverUrl })}>▶ {t.title}</button>
                      </li>
                    ))}
                  </ol>
                  <div className="row">
                    <button className="btn ghost small" onClick={() => setDraft(a)}>Edit</button>
                    <button className="btn ghost small" onClick={() => recover(a)}>New cover</button>
                    <button className="btn ghost small" onClick={() => confirm(`Delete “${a.title}”?`) && removeAlbum(a.id)}>Delete</button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </main>
  );
}
