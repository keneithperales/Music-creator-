import { describe, expect, it } from "vitest";
import {
  MockImageProvider,
  MockMusicProvider,
  buildStylePrompt,
  countWordSyllables,
  formatSections,
  lyricsStats,
  parseSections,
  rhymeScheme,
} from "./index";

const SONG = `[Verse 1]
City lights are burning bright
I keep driving through the night

[Chorus]
Hold on, hold on
We were made to carry on`;

describe("lyrics", () => {
  it("parses tagged sections", () => {
    const s = parseSections(SONG);
    expect(s.map((x) => x.kind)).toEqual(["verse", "chorus"]);
    expect(s[0].lines).toHaveLength(2);
    expect(formatSections(s)).toBe(SONG);
  });

  it("treats untagged text as a verse", () => {
    expect(parseSections("just a line")[0]).toMatchObject({ kind: "verse", lines: ["just a line"] });
  });

  it("counts syllables roughly", () => {
    expect(countWordSyllables("night")).toBe(1);
    expect(countWordSyllables("burning")).toBe(2);
    expect(countWordSyllables("carry")).toBe(2);
  });

  it("finds a couplet rhyme scheme", () => {
    expect(rhymeScheme(["burning bright", "through the night", "hold on", "carry on"])).toBe("AABB");
  });

  it("computes stats", () => {
    expect(lyricsStats(SONG)).toMatchObject({ sections: 2, lines: 4 });
  });

  it("builds style prompts", () => {
    expect(buildStylePrompt({ genre: "Pop", mood: "Hopeful", vocals: "female", bpm: 120 })).toBe(
      "Pop, hopeful, female vocals, 120 bpm",
    );
  });
});

describe("mock providers", () => {
  it("music job becomes ready after the delay", async () => {
    let t = 1_000_000;
    const p = new MockMusicProvider(1000, () => t);
    const job = await p.generate({ title: "x", lyrics: "y", style: "pop" });
    expect((await p.getJob(job.jobId)).status).toBe("generating");
    t += 1500;
    const done = await p.getJob(job.jobId);
    expect(done.status).toBe("ready");
    expect(done.audioUrl).toMatch(/^https:/);
  });

  it("cover is a deterministic svg data url", async () => {
    const p = new MockImageProvider();
    const a = await p.generateCover({ prompt: "sunset", title: "<Night & Day>" });
    const b = await p.generateCover({ prompt: "sunset", title: "<Night & Day>" });
    expect(a.url).toBe(b.url);
    expect(a.url.startsWith("data:image/svg+xml;base64,")).toBe(true);
  });
});
