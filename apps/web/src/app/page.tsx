import Link from "next/link";

const STEPS = [
  { n: 1, href: "/write", title: "Write your lyrics", body: "Start from an idea, pick a genre and mood, and let the AI co-writer draft a full song. Then edit line by line, find rhymes, and polish it." },
  { n: 2, href: "/create", title: "Turn it into a song", body: "Choose a sound, vocals and tempo. Generate, then extend it or make a cover in a new style." },
  { n: 3, href: "/albums", title: "Design covers & albums", body: "Generate cover art, group your songs into albums, and let AI suggest the album concept and tracklist." },
  { n: 4, href: "/library", title: "Listen, download, share", body: "All your songs in one library with a built-in player and downloads." },
];

export default function Home() {
  return (
    <main>
      <h1>Make a song in four steps.</h1>
      <p className="sub">No music experience needed. Write with an AI co-writer, generate the track, and package it as an album.</p>
      <div className="grid two">
        {STEPS.map((s) => (
          <Link key={s.n} href={s.href} className="panel">
            <div className="step">Step {s.n}</div>
            <h2>{s.title}</h2>
            <p className="muted" style={{ margin: 0 }}>{s.body}</p>
          </Link>
        ))}
      </div>
      <div className="tip" style={{ marginTop: 24 }}>
        New to songwriting? Most hits follow Verse → Chorus → Verse → Chorus → Bridge → Chorus. Pick the “Radio hit” structure in Write to start with that shape.
      </div>
    </main>
  );
}
