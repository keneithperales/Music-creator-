import type { GenerateCoverRequest } from "@music-creator/core";
import { authorize, logUsage } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/http";
import { getImageProvider } from "@/lib/providers";

export async function POST(request: Request) {
  const body = await readJson<GenerateCoverRequest>(request);
  if (!body?.prompt?.trim()) return jsonError("Describe the cover you want");
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;
  try {
    const cover = await getImageProvider().generateCover(body);
    logUsage(auth.userId, "cover");
    return Response.json(cover);
  } catch (err) {
    console.error("cover generation failed", err);
    return jsonError("Cover generation failed", 502);
  }
}
