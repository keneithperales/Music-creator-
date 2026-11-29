import type { GenerateCoverRequest } from "@music-creator/core";
import { jsonError, readJson } from "@/lib/http";
import { getImageProvider } from "@/lib/providers";

export async function POST(request: Request) {
  const body = await readJson<GenerateCoverRequest>(request);
  if (!body?.prompt?.trim()) return jsonError("Describe the cover you want");
  try {
    return Response.json(await getImageProvider().generateCover(body));
  } catch (err) {
    console.error("cover generation failed", err);
    return jsonError("Cover generation failed", 502);
  }
}
