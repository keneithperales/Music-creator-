import type { LyricSection, SectionKind } from "./types";

const TAG_RE = /^\s*\[([^\]]+)\]\s*$/;

const KIND_ALIASES: Record<string, SectionKind> = {
  intro: "intro",
  verse: "verse",
  "pre-chorus": "pre-chorus",
  prechorus: "pre-chorus",
  "pre chorus": "pre-chorus",
  chorus: "chorus",
  refrain: "chorus",
  bridge: "bridge",
  outro: "outro",
  hook: "hook",
  instrumental: "instrumental",
  solo: "instrumental",
  break: "instrumental",
};

function kindFromLabel(label: string): SectionKind {
  const base = label.toLowerCase().replace(/\d+/g, "").trim();
  return KIND_ALIASES[base] ?? "verse";
}

/** Splits lyrics into sections using [Tag] lines. Untagged leading text becomes a verse. */
export function parseSections(body: string): LyricSection[] {
  const sections: LyricSection[] = [];
  let current: LyricSection | null = null;
  for (const raw of body.split(/\r?\n/)) {
    const tag = raw.match(TAG_RE);
    if (tag) {
      current = { kind: kindFromLabel(tag[1]), label: tag[1].trim(), lines: [] };
      sections.push(current);
      continue;
    }
    const line = raw.trim();
    if (!line) continue;
    if (!current) {
      current = { kind: "verse", label: "Verse", lines: [] };
      sections.push(current);
    }
    current.lines.push(line);
  }
  return sections;
}

/** Joins sections back into tagged lyrics. */
export function formatSections(sections: LyricSection[]): string {
  return sections
    .map((s) => [`[${s.label}]`, ...s.lines].join("\n"))
    .join("\n\n");
}

/** Heuristic English syllable count for one word. */
export function countWordSyllables(word: string): number {
  let w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const groups = w.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function countLineSyllables(line: string): number {
  return line
    .split(/\s+/)
    .filter(Boolean)
    .reduce((n, word) => n + countWordSyllables(word), 0);
}

/** The ending sound used for loose rhyme matching: last vowel group and what follows. */
export function rhymeKey(line: string): string {
  const words = line.toLowerCase().replace(/[^a-z\s']/g, "").trim().split(/\s+/);
  const last = words[words.length - 1] ?? "";
  const m = last.match(/[aeiouy]+[^aeiouy]*$/);
  return m ? m[0] : last;
}

/**
 * Labels each line with a rhyme letter (A, B, C...) by matching ending sounds,
 * e.g. ["AABB"] for couplets. Useful to show beginners their rhyme scheme.
 */
export function rhymeScheme(lines: string[]): string {
  const keys: string[] = [];
  let scheme = "";
  for (const line of lines) {
    const key = rhymeKey(line);
    let idx = keys.indexOf(key);
    if (idx === -1) {
      keys.push(key);
      idx = keys.length - 1;
    }
    scheme += String.fromCharCode(65 + (idx % 26));
  }
  return scheme;
}

export interface LyricsStats {
  sections: number;
  lines: number;
  words: number;
  /** Rough sung length assuming ~3 syllables per second. */
  estimatedSeconds: number;
}

export function lyricsStats(body: string): LyricsStats {
  const sections = parseSections(body);
  const lines = sections.flatMap((s) => s.lines);
  const words = lines.reduce((n, l) => n + l.split(/\s+/).filter(Boolean).length, 0);
  const syllables = lines.reduce((n, l) => n + countLineSyllables(l), 0);
  return {
    sections: sections.length,
    lines: lines.length,
    words,
    estimatedSeconds: Math.round(syllables / 3),
  };
}
