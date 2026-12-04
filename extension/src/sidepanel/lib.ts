import type { ParsedResume, Usage } from "../lib/types";

/** Human name for a resume source id (FR-9, FR-12). */
export function sourceLabel(resume: ParsedResume, id: string): string {
  if (id === "skills") return "Skills";
  if (id === "summary") return "Summary";
  const exp = resume.experience.find((e) => e.id === id);
  if (exp) return [exp.title, exp.company].filter(Boolean).join(", ");
  const proj = resume.projects.find((p) => p.id === id);
  if (proj) return `Project: ${proj.name}`;
  const edu = resume.education.find((e) => e.id === id);
  if (edu) return [edu.degree, edu.school].filter(Boolean).join(", ");
  return "Your resume";
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** "3 of 5 free letters left this month", or null on unlimited plans. */
export function usageLine(usage: Usage | null, kind: "checks" | "drafts", cap: number | null): string | null {
  if (!usage || cap === null) return null;
  const left = kind === "checks" ? usage.matchChecksLeft : usage.draftsLeft;
  if (left === null) return null;
  const noun = kind === "checks" ? "job checks" : "cover letters";
  return `${left} of ${cap} free ${noun} left this month`;
}

/** Splits text into plain and highlighted runs, first occurrence of each phrase, no overlaps. */
export function highlightRuns(text: string, phrases: { text: string; source: string }[]) {
  const hits = phrases
    .map((p) => ({ ...p, at: text.indexOf(p.text) }))
    .filter((p) => p.at >= 0)
    .sort((a, b) => a.at - b.at);
  const runs: { text: string; source?: string }[] = [];
  let pos = 0;
  for (const h of hits) {
    if (h.at < pos) continue;
    if (h.at > pos) runs.push({ text: text.slice(pos, h.at) });
    runs.push({ text: h.text, source: h.source });
    pos = h.at + h.text.length;
  }
  if (pos < text.length) runs.push({ text: text.slice(pos) });
  return runs;
}
