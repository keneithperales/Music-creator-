"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  GENRES,
  MOODS,
  STRUCTURES,
  countLineSyllables,
  lyricsStats,
  parseSections,
  rhymeScheme,
  type LyricsAction,
  type LyricsAssistResponse,
  type LyricsDraft,
} from "@music-creator/core";
import { Chips } from "@/components/Chips";
import { api } from "@/lib/api";
import { now, uid, upsertDraft, useLibrary } from "@/lib/store";

const blank = (): LyricsDraft => ({
  id: uid(),
  title: "",
  body: "",
  genre: "",
  mood: "",
  style: "",
  createdAt: now(),
  updatedAt: now(),
  history: [],
});

export default function WritePage() {
  const { drafts } = useLibrary();
  const [draft, setDraft] = useState<LyricsDraft>(blank);
  const [idea, setIdea] = useState("");
  const [structure, setStructure] = useState("Radio hit");
  const [busy, setBusy] = useState<LyricsAction | null>(null);
  const [result, setResult] = useState<LyricsAssistResponse | null>(null);
  const [error, setError] = useState("");
  const [line, setLine] = useState("");
  const [word, setWord] = useState("");
  const [saved, setSaved] = useState(false);

  const set = (patch: Partial<LyricsDraft>) => {
    setSaved(false);
    setDraft((d) => ({ ...d, ...patch }));
  };
  const stats = useMemo(() => lyricsStats(draft.body), [draft.body]);
  const sections = useMemo(() => parseSections(draft.body), [draft.body]);

  async function run(action: LyricsAction) {
    setBusy(action);
    setError("");
    try {
      const res = await api.lyrics({
        action,
        idea,
        genre: draft.genre,
        mood: draft.mood,
        structure: STRUCTURES[structure],
        lyrics: draft.body,
        line,
        word,
      });
      setResult(res);
      if (res.lyrics && (action === "write" || action === "polish")) {
        set({ body: res.lyrics, title: draft.title || res.title || "", style: res.style ?? draft.style });
      } else if (res.lyrics && action === "continue") {
        set({ body: `${draft.body.trimEnd()}\n\n${res.lyrics}` });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  }

  function save() {
    upsertDraft(draft);
    setSaved(true);
  }

  return (
    <main>
      <h1>Write</h1>
      <p className="sub">Describe your song, let the co-writer draft it, then make it yours.</p>

      <div className="grid two">
        <section className="panel">
          <div className="step">1 · Your idea</div>
          <textarea
            style={{ minHeight: 90 }}
            placeholder="e.g. A summer love that ended when she moved to another city"
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
          />
          <label>Genre</label>
          <Chips options={GENRES} value={draft.genre} onChange={(genre) => set({ genre })} />
          <label>Mood</label>
          <Chips options={MOODS} value={draft.mood} onChange={(mood) => set({ mood })} />
          <label>Structure</label>
          <Chips options={Object.keys(STRUCTURES)} value={structure} onChange={(s) => setStructure(s || "Radio hit")} />
          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn" disabled={!!busy} onClick={() => run("write")}>
              {busy === "write" ? "Writing…" : "✨ Write my song"}
            </button>
          </div>

          <div className="step" style={{ marginTop: 24 }}>Co-writer tools</div>
          <div className="row">
            <button className="btn ghost small" disabled={!!busy || !draft.body} onClick={() => run("continue")}>Add next section</button>
            <button className="btn ghost small" disabled={!!busy || !draft.body} onClick={() => run("polish")}>Polish</button>
            <button className="btn ghost small" disabled={!!busy || !draft.body} onClick={() => run("title")}>Title ideas</button>
          </div>
          <label>Rewrite a line</label>
          <div className="row">
            <input style={{ flex: 1 }} value={line} onChange={(e) => setLine(e.target.value)} placeholder="Paste a line" />
            <button className="btn ghost small" disabled={!!busy || !line} onClick={() => run("rewrite-line")}>Alternatives</button>
          </div>
          <label>Find rhymes</label>
          <div className="row">
            <input style={{ flex: 1 }} value={word} onChange={(e) => setWord(e.target.value)} placeholder="A word" />
            <button className="btn ghost small" disabled={!!busy || !word} onClick={() => run("rhymes")}>Rhymes</button>
          </div>

          {error && <div className="error">{error}</div>}
          {result?.options && (
            <div style={{ marginTop: 12 }}>
              <div className="chips">
                {result.options.map((o) => (
                  <button key={o} className="chip" title="Copy" onClick={() => navigator.clipboard?.writeText(o)}>
                    {o}
                  </button>
                ))}
              </div>
              <div className="muted" style={{ marginTop: 6 }}>Click an option to copy it.</div>
            </div>
          )}
          {result?.tip && <div className="tip">💡 {result.tip}</div>}
        </section>

        <section className="panel">
          <div className="step">2 · Lyrics</div>
          <input placeholder="Song title" value={draft.title} onChange={(e) => set({ title: e.target.value })} />
          <label>Lyrics: use [Verse], [Chorus], [Bridge] tags</label>
          <textarea value={draft.body} onChange={(e) => set({ body: e.target.value })} placeholder={"[Verse 1]\n...\n\n[Chorus]\n..."} />
          <label>Style for the music</label>
          <input value={draft.style} onChange={(e) => set({ style: e.target.value })} placeholder="Pop, hopeful, female vocals, 110 bpm" />

          <div className="muted" style={{ marginTop: 12 }}>
            {stats.sections} sections · {stats.lines} lines · {stats.words} words · ~{Math.floor(stats.estimatedSeconds / 60)}:
            {String(stats.estimatedSeconds % 60).padStart(2, "0")} sung
          </div>
          {sections.length > 0 && (
            <div className="sections" style={{ marginTop: 8 }}>
              {sections.map((s, i) => (
                <div key={i}>
                  <span>{s.label}</span>
                  <span>
                    rhyme {rhymeScheme(s.lines) || "-"} · syllables {s.lines.map(countLineSyllables).join("/") || "-"}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn ghost" onClick={save} disabled={!draft.body.trim()}>
              {saved ? "Saved ✓" : "Save draft"}
            </button>
            <Link
              className="btn"
              href={`/create?draft=${draft.id}`}
              onClick={() => upsertDraft(draft)}
              aria-disabled={!draft.body.trim()}
              style={draft.body.trim() ? undefined : { opacity: 0.5, pointerEvents: "none" }}
            >
              Make it a song →
            </Link>
          </div>
        </section>
      </div>

      {drafts.length > 0 && (
        <section className="panel" style={{ marginTop: 16 }}>
          <h2>Your drafts</h2>
          <div className="chips">
            {drafts.map((d) => (
              <button key={d.id} className={`chip ${d.id === draft.id ? "on" : ""}`} onClick={() => setDraft(d)}>
                {d.title || "Untitled"}
              </button>
            ))}
          </div>
          {draft.history.length > 0 && (
            <>
              <label>Version history</label>
              <div className="chips">
                {draft.history.map((h) => (
                  <button key={h.savedAt} className="chip" onClick={() => set({ body: h.body })}>
                    Restore {new Date(h.savedAt).toLocaleString()}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      )}
    </main>
  );
}
