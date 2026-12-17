/** The one-tap rewrites in the letter's Humanize card. Ids match the backend's HUMANIZE_MODES. */
export type HumanizeMode = "natural" | "simpler" | "personal" | "shorter";

export const HUMANIZE_TOOLS: { id: HumanizeMode; label: string; hint: string }[] = [
  { id: "natural", label: "Sound natural", hint: "Less like AI or a template" },
  { id: "simpler", label: "Simpler words", hint: "Easy to read for anyone" },
  { id: "personal", label: "More personal", hint: "Warmer, in your own voice" },
  { id: "shorter", label: "Shorter", hint: "About a quarter shorter" },
];

/**
 * Words that make a letter read as AI-written. Checked in the panel, nothing is sent.
 * The backend's AI_TELLS in job-ai.ts uses the same list: keep the two in step.
 */
const AI_TELLS =
  /\b(?:moreover|furthermore|additionally|delve|delving|tapestry|realm|testament|showcas(?:e|ed|ing)|foster(?:ed|ing)?|seamless(?:ly)?|robust|cutting[- ]edge|utiliz(?:e|ed|ing)|spearhead(?:ed|ing)?|honed|elevate|pivotal|navigat(?:e|ing) the|in today's)\b/gi;

/** AI-sounding words in the letter, once each, plus a note if every sentence is about the same length. */
export function aiTells(text: string): { words: string[]; flatRhythm: boolean } {
  const words = [...new Set((text.match(AI_TELLS) ?? []).map((w) => w.toLowerCase()))];
  if (text.includes("—")) words.push("em dash");
  const lengths = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim().split(/\s+/).length)
    .filter((n) => n > 3);
  let flatRhythm = false;
  if (lengths.length >= 6) {
    const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    const sd = Math.sqrt(lengths.reduce((a, n) => a + (n - mean) ** 2, 0) / lengths.length);
    flatRhythm = sd / mean < 0.25;
  }
  return { words, flatRhythm };
}
