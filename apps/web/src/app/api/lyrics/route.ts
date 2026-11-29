import type { LyricsAssistRequest } from "@music-creator/core";
import { authorize, logUsage } from "@/lib/auth";
import { assistLyrics, demoLyrics, hasClaude } from "@/lib/claude";
import { jsonError, readJson } from "@/lib/http";

const ACTIONS = new Set(["write", "continue", "rewrite-line", "rhymes", "polish", "title", "album-concept"]);
const MAX_INPUT = 8000;

export async function POST(request: Request) {
  const body = await readJson<LyricsAssistRequest>(request);
  if (!body || !ACTIONS.has(body.action)) return jsonError("Unknown action");
  if (JSON.stringify(body).length > MAX_INPUT) return jsonError("Input is too long");
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;
  if (!hasClaude()) return Response.json({ ...demoLyrics(body), demo: true });
  try {
    const result = await assistLyrics(body);
    logUsage(auth.userId, "lyrics");
    return Response.json(result);
  } catch (err) {
    console.error("lyrics assist failed", err);
    return jsonError(err instanceof Error ? err.message : "Co-writer failed", 502);
  }
}
