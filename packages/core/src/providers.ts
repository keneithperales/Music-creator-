import type {
  CoverResult,
  GenerateCoverRequest,
  GenerateSongRequest,
  GenerationJob,
} from "./types";

/**
 * A music generation backend. Real providers (a Suno gateway, Udio, ElevenLabs
 * Music, Stable Audio...) implement this so the app never depends on one vendor.
 */
export interface MusicProvider {
  readonly name: string;
  readonly capabilities: { extend: boolean; cover: boolean; stems: boolean; instrumental: boolean };
  /** Starts a generation and returns a job to poll. */
  generate(req: GenerateSongRequest): Promise<GenerationJob>;
  /** Returns the current state of a job. */
  getJob(jobId: string): Promise<GenerationJob>;
}

/** An image backend for album and single covers. */
export interface ImageProvider {
  readonly name: string;
  generateCover(req: GenerateCoverRequest): Promise<CoverResult>;
}

/** Royalty-free sample audio used by the mock provider so the player works end to end. */
export const MOCK_AUDIO_URLS = [
  "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
  "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
  "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Pretends to generate music: a job is "generating" for `delayMs`, then "ready"
 * with a sample track. Job state is encoded in the job id so it works across
 * stateless serverless invocations.
 */
export class MockMusicProvider implements MusicProvider {
  readonly name = "mock";
  readonly capabilities = { extend: true, cover: true, stems: false, instrumental: true };

  constructor(private readonly delayMs = 4000, private readonly now = () => Date.now()) {}

  async generate(req: GenerateSongRequest): Promise<GenerationJob> {
    const seed = hash(`${req.title}|${req.style}|${req.lyrics}|${req.parent?.mode ?? ""}`);
    const jobId = `mock_${this.now().toString(36)}_${seed.toString(36)}`;
    return { jobId, status: "generating" };
  }

  async getJob(jobId: string): Promise<GenerationJob> {
    const [, startedAt, seed] = jobId.split("_");
    if (!startedAt || !seed) return { jobId, status: "failed", error: "Unknown job" };
    const started = parseInt(startedAt, 36);
    if (this.now() - started < this.delayMs) return { jobId, status: "generating" };
    const n = parseInt(seed, 36);
    return {
      jobId,
      status: "ready",
      audioUrl: MOCK_AUDIO_URLS[n % MOCK_AUDIO_URLS.length],
      durationSec: 150 + (n % 90),
    };
  }
}

function escapeXml(s: string): string {
  return s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Generates a deterministic gradient SVG cover as a data URL, so covers work with no API key. */
export class MockImageProvider implements ImageProvider {
  readonly name = "mock";

  async generateCover(req: GenerateCoverRequest): Promise<CoverResult> {
    const h = hash(`${req.prompt}|${req.style ?? ""}`);
    const hueA = h % 360;
    const hueB = (hueA + 60 + (h >> 9) % 120) % 360;
    const title = escapeXml((req.title ?? "").slice(0, 40));
    const circles = Array.from({ length: 6 }, (_, i) => {
      const v = hash(`${h}-${i}`);
      return `<circle cx="${v % 1024}" cy="${(v >> 10) % 1024}" r="${80 + (v >> 20) % 260}" fill="hsl(${(hueA + i * 40) % 360} 90% 60%)" opacity="0.25"/>`;
    }).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hueA} 80% 18%)"/><stop offset="1" stop-color="hsl(${hueB} 85% 45%)"/></linearGradient></defs>
<rect width="1024" height="1024" fill="url(#g)"/>${circles}
<text x="64" y="940" font-family="Helvetica, Arial, sans-serif" font-size="72" font-weight="700" fill="#fff">${title}</text>
</svg>`;
    // btoa needs a binary string; encode as UTF-8 first. btoa exists in Node, browsers and Hermes.
    const bytes = new TextEncoder().encode(svg);
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    const b64 = btoa(bin);
    return { url: `data:image/svg+xml;base64,${b64}`, provider: this.name };
  }
}
