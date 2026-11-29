import { getMusicProvider } from "@/lib/providers";

export async function GET(_request: Request, ctx: RouteContext<"/api/songs/[jobId]">) {
  const { jobId } = await ctx.params;
  return Response.json(await getMusicProvider().getJob(jobId));
}
