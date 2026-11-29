import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { LyricsAssistRequest, LyricsAssistResponse } from "@music-creator/core";

const MODEL = process.env.LYRICS_MODEL ?? "claude-opus-5-5";

const ResponseSchema = z.object({
  lyrics: z.string().optional().describe("Lyrics with [Section] tags on their own lines"),
  options: z.array(z.string()).optional().describe("Short alternatives: lines, rhymes or titles"),
  title: z.string().optional(),
  style: z.string().optional().describe("Comma-separated music style prompt: genre, mood, instruments, vocals, tempo"),
  concept: z.string().optional(),
  tracklist: z.array(z.string()).optional(),
  tip: z.string().optional().describe("One short, friendly songwriting tip for a beginner"),
});

// Stable system prompt kept first so it can be cached across requests.
const SYSTEM = `You are a warm, skilled songwriting coach inside a music creation app for beginners.
You write original lyrics only. Never reproduce or closely imitate copyrighted lyrics, and never name real artists in style prompts; describe the sound instead (genre, era, instruments, vocal type, tempo).
Lyrics format: put each section tag on its own line in square brackets, e.g. [Verse 1], [Pre-Chorus], [Chorus], [Bridge], [Outro]. Keep lines singable: consistent syllable counts within a section, clear rhymes, concrete images, a memorable hook in the chorus.
Always include a short beginner tip. Fill only the fields relevant to the requested action.`;

function userPrompt(r: LyricsAssistRequest): string {
  const ctx = [
    r.genre && `Genre: ${r.genre}`,
    r.mood && `Mood: ${r.mood}`,
    r.language && `Language: ${r.language}`,
    r.structure?.length && `Structure: ${r.structure.join(" → ")}`,
  ]
    .filter(Boolean)
    .join("\n");
  const lyrics = r.lyrics ? `\n\nCurrent lyrics:\n<lyrics>\n${r.lyrics}\n</lyrics>` : "";
  switch (r.action) {
    case "write":
      return `Write a complete original song.\nIdea: ${r.idea ?? "surprise me"}\n${ctx}\nReturn lyrics, a title and a style prompt.`;
    case "continue":
      return `Write the next section that fits this song. Return only the new section in lyrics.\n${ctx}${lyrics}`;
    case "rewrite-line":
      return `Give 5 alternative versions of this line that keep its meaning, rhyme and syllable count: "${r.line}". Return them in options.\n${ctx}${lyrics}`;
    case "rhymes":
      return `List 12 rhymes and near rhymes for "${r.word}" that would fit a ${r.genre ?? ""} song, singable words first. Return them in options.`;
    case "polish":
      return `Polish these lyrics: tighten meter, sharpen imagery, strengthen the hook. Keep the story, the section tags and roughly the same length. Return the full lyrics.\n${ctx}${lyrics}`;
    case "title":
      return `Suggest 6 catchy song titles for these lyrics. Return them in options.${lyrics}\n${ctx}`;
    case "album-concept":
      return `Create an album concept: title, a 2-3 sentence concept, a 10-track tracklist, and a cover-art style prompt in style.\nIdea: ${r.idea ?? ""}\n${ctx}`;
  }
}

let client: Anthropic | null = null;

export function hasClaude(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function assistLyrics(req: LyricsAssistRequest): Promise<LyricsAssistResponse> {
  client ??= new Anthropic();
  const message = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    // Server-side fallback: if a request is declined, the API retries on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(ResponseSchema) },
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: userPrompt(req) }],
  });
  if (message.stop_reason === "refusal") {
    throw new Error("The co-writer couldn't help with that request. Try rephrasing your idea.");
  }
  if (!message.parsed_output) throw new Error("The co-writer returned an unexpected response.");
  return message.parsed_output;
}

/** Offline stand-in so the app is usable without an API key. */
export function demoLyrics(req: LyricsAssistRequest): LyricsAssistResponse {
  const tip = "Add ANTHROPIC_API_KEY to enable the real AI co-writer.";
  switch (req.action) {
    case "rhymes":
      return { options: ["light", "night", "bright", "flight", "tonight", "alright"], tip };
    case "rewrite-line":
    case "title":
      return { options: ["Midnight Static", "Paper Crowns", "Neon Heartbeat"], tip };
    case "album-concept":
      return {
        title: "Night Drive",
        concept: "A late-night journey through a city that never sleeps, from restless longing to hopeful sunrise.",
        tracklist: ["Ignition", "City Glow", "Rearview", "Static Hearts", "Sunrise Exit"],
        style: "Neon synthwave, chrome skyline, purple and teal",
        tip,
      };
    default:
      return {
        title: "City Lights",
        style: [req.genre ?? "Pop", req.mood?.toLowerCase() ?? "hopeful", "female vocals, 110 bpm"].join(", "),
        lyrics: `[Verse 1]\nCity lights are burning bright\nI keep driving through the night\n\n[Chorus]\nHold on, hold on\nWe were made to carry on`,
        tip,
      };
  }
}
