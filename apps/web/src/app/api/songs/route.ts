import type { GenerateSongRequest } from "@music-creator/core";
import { authorize, logUsage } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/http";
import { getMusicProvider } from "@/lib/providers";

export async function POST(request: Request) {
  const body = await readJson<GenerateSongRequest>(request);
  if (!body?.style?.trim()) return jsonError("A style prompt is required");
  if (!body.instrumental && !body.lyrics?.trim()) return jsonError("Add lyrics or choose instrumental");
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;
  const provider = getMusicProvider();
  if (body.parent && !provider.capabilities[body.parent.mode]) {
    return jsonError(`${provider.name} can't ${body.parent.mode} songs`);
  }
  try {
    const job = await provider.generate(body);
    logUsage(auth.userId, "song");
    return Response.json({ ...job, provider: provider.name });
  } catch (err) {
    console.error("song generation failed", err);
    return jsonError("Song generation failed", 502);
  }
}
