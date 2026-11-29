/** Beginner-friendly presets shown as chips in the guided flows. */

export const GENRES = [
  "Pop",
  "Hip-Hop",
  "R&B",
  "Rock",
  "Indie",
  "EDM",
  "Lo-fi",
  "Country",
  "Latin",
  "Reggaeton",
  "K-Pop",
  "Jazz",
  "Gospel",
  "Acoustic",
  "Cinematic",
] as const;

export const MOODS = [
  "Happy",
  "Heartbroken",
  "Hype",
  "Chill",
  "Romantic",
  "Nostalgic",
  "Dark",
  "Hopeful",
  "Angry",
  "Dreamy",
] as const;

export const STRUCTURES: Record<string, string[]> = {
  "Radio hit": ["Intro", "Verse 1", "Pre-Chorus", "Chorus", "Verse 2", "Pre-Chorus", "Chorus", "Bridge", "Chorus", "Outro"],
  "Short & sweet": ["Verse 1", "Chorus", "Verse 2", "Chorus"],
  "Rap": ["Intro", "Verse 1", "Hook", "Verse 2", "Hook", "Verse 3", "Hook", "Outro"],
  "Ballad": ["Verse 1", "Verse 2", "Chorus", "Verse 3", "Chorus", "Bridge", "Chorus", "Outro"],
};

export const COVER_STYLES = [
  "Neon synthwave",
  "Film photo",
  "Minimal typography",
  "Oil painting",
  "Anime",
  "3D render",
  "Grunge collage",
  "Watercolor",
] as const;

/** Builds the style prompt sent to the music provider from beginner choices. */
export function buildStylePrompt(opts: {
  genre?: string;
  mood?: string;
  vocals?: "male" | "female" | "duet" | "none";
  bpm?: number;
  extra?: string;
}): string {
  const parts = [opts.genre, opts.mood?.toLowerCase()];
  if (opts.vocals && opts.vocals !== "none") parts.push(`${opts.vocals} vocals`);
  if (opts.vocals === "none") parts.push("instrumental");
  if (opts.bpm) parts.push(`${opts.bpm} bpm`);
  if (opts.extra) parts.push(opts.extra);
  return parts.filter(Boolean).join(", ");
}
