import type { CoverResult, GenerateCoverRequest, GenerateSongRequest, GenerationJob } from "./types";

/** Actions the lyrics co-writer (Claude) supports. */
export type LyricsAction =
  | "write" // full song from an idea
  | "continue" // add the next section
  | "rewrite-line" // alternatives for one line
  | "rhymes" // rhymes / near rhymes for a word
  | "polish" // tighten meter and imagery, keep meaning
  | "title" // title ideas
  | "album-concept"; // album name, concept and tracklist

export interface LyricsAssistRequest {
  action: LyricsAction;
  idea?: string;
  genre?: string;
  mood?: string;
  structure?: string[];
  lyrics?: string;
  line?: string;
  word?: string;
  /** Language to write in, e.g. "English", "Spanish". */
  language?: string;
}

export interface LyricsAssistResponse {
  /** Full or partial lyrics with [Section] tags, when the action produces lyrics. */
  lyrics?: string;
  /** Short options: alternative lines, rhymes or titles. */
  options?: string[];
  title?: string;
  /** Suggested style prompt for the music provider. */
  style?: string;
  /** Album concept, for album-concept. */
  concept?: string;
  tracklist?: string[];
  /** One friendly tip for beginners. */
  tip?: string;
}

/** Typed client for the web app's API routes, shared by web and mobile. */
export class MusicCreatorApi {
  /**
   * @param getToken returns the signed-in user's access token, if any. It is sent
   * as a Bearer token so the server can attribute usage (and require sign-in
   * when AI_REQUIRES_SIGN_IN is on).
   */
  constructor(
    private readonly baseUrl = "",
    private readonly getToken: () => Promise<string | undefined> = async () => undefined,
  ) {}

  private async headers(json: boolean): Promise<Record<string, string>> {
    const h: Record<string, string> = json ? { "content-type": "application/json" } : {};
    const token = await this.getToken().catch(() => undefined);
    if (token) h.authorization = `Bearer ${token}`;
    return h;
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "POST",
      headers: await this.headers(true),
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
    return data as T;
  }

  lyrics(req: LyricsAssistRequest) {
    return this.post<LyricsAssistResponse>("/api/lyrics", req);
  }

  generateSong(req: GenerateSongRequest) {
    return this.post<GenerationJob & { provider: string }>("/api/songs", req);
  }

  async songStatus(jobId: string): Promise<GenerationJob> {
    const res = await fetch(`${this.baseUrl}/api/songs/${encodeURIComponent(jobId)}`, { headers: await this.headers(false) });
    if (!res.ok) throw new Error(`Status check failed (${res.status})`);
    return res.json();
  }

  cover(req: GenerateCoverRequest) {
    return this.post<CoverResult>("/api/covers", req);
  }

  /** Polls a job until it is ready or failed. */
  async waitForSong(jobId: string, opts: { intervalMs?: number; timeoutMs?: number; onTick?: (j: GenerationJob) => void } = {}) {
    const { intervalMs = 2000, timeoutMs = 5 * 60_000, onTick } = opts;
    const start = Date.now();
    for (;;) {
      const job = await this.songStatus(jobId);
      onTick?.(job);
      if (job.status === "ready" || job.status === "failed") return job;
      if (Date.now() - start > timeoutMs) return { ...job, status: "failed" as const, error: "Timed out" };
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }
}
