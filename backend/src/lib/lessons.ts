import { ObjectId } from "mongodb";
import { collections, type ReviewStatDoc } from "./db";
import type { ReviewKind, ReviewNote } from "./schemas";

/**
 * Learning from the review, in the background. Every review note is kept three ways:
 * - shared (sharedLessons): the note's anonymous rule, by job type, so letters
 *   for related jobs, anyone's, avoid it from the first draft.
 * - per user (lessons): kind, count and the latest notes, so that user's next
 *   letter avoids what went wrong before. Deleted with the account.
 * - counts (reviewStats): anonymous daily totals by kind, for the operator.
 * Nothing here is shown in the panel, and none of it can fail a request.
 */

/** What to avoid, per kind, in words the writer can act on. */
export const KIND_REMINDER: Record<ReviewKind, string> = {
  truth: "Stating something the resume doesn't show, or claiming a listed gap.",
  undercut: "Arguing against the candidate: calling their own work irrelevant, shrinking it or apologizing.",
  gaps: "Naming more than one gap, or a gap in years of experience.",
  opener: "Opening with who they are, why they are writing, or a list of skills.",
  close: "Ending without asking for a specific next step.",
  rules: "Breaking one of the candidate's own letter rules.",
  tailor: "A letter that could go to any company: no job title, nothing tied to this post.",
  company: "Leaving out this employer's name, or naming another company.",
  missing: "Skipping a must-have the resume proves.",
  filler: "Sentences that answer nothing the post asks for.",
  proof: "Labels like 'strong skills in' instead of a concrete fact.",
  employer: "Talking about what the job does for the candidate instead of what they do for the employer.",
  copy: "Retelling the resume or copying its lines word for word.",
  length: "A letter much longer or shorter than a quick read.",
  tone: "Template wording or stock phrases.",
};

/** A personal problem reaches the writer once it has shown up in this many letters or fixes. */
const PERSONAL_MIN = 2;
const EXAMPLES_KEPT = 3;
/** Shared rules given to each letter: this job type's most common, then the most common overall. */
const SHARED_FOR_TYPE = 6;
const SHARED_OVERALL = 3;
const DAY = 86_400_000;

const utcDay = (d = new Date()) => new Date(Math.floor(d.getTime() / DAY) * DAY);
const keyOf = (lesson: string) => lesson.toLowerCase().replace(/[^\p{L}\s]/gu, "").replace(/\s+/g, " ").trim();
const quietly = async (what: string, run: () => Promise<unknown>) => {
  try {
    await run();
  } catch (err) {
    console.warn(JSON.stringify({ event: "lessons_failed", what, error: err instanceof Error ? err.message : String(err) }));
  }
};

/** One per kind per letter; the must version wins. */
function byKind(notes: ReviewNote[]): ReviewNote[] {
  const seen = new Map<ReviewKind, ReviewNote>();
  for (const n of notes) {
    const had = seen.get(n.kind);
    if (!had || (had.severity === "should" && n.severity === "must")) seen.set(n.kind, n);
  }
  return [...seen.values()];
}

async function countStats(notes: ReviewNote[], stage: ReviewStatDoc["stage"]) {
  if (!notes.length) return;
  const { reviewStats } = await collections();
  const day = utcDay();
  await reviewStats.bulkWrite(
    notes.map((n) => ({
      updateOne: {
        filter: { day, kind: n.kind, severity: n.severity, stage },
        update: { $inc: { count: 1 }, $setOnInsert: { _id: new ObjectId() } },
        upsert: true,
      },
    })),
    { ordered: false },
  );
}

async function rememberForUser(userId: ObjectId, notes: ReviewNote[]) {
  if (!notes.length) return;
  const { lessons } = await collections();
  const now = new Date();
  await lessons.bulkWrite(
    notes.map((n) => ({
      updateOne: {
        filter: { userId, kind: n.kind },
        update: {
          $inc: { count: 1 },
          $push: { examples: { $each: [{ note: n.note.slice(0, 300), quote: n.quote?.slice(0, 200) ?? null, at: now }], $slice: -EXAMPLES_KEPT } },
          $set: { lastSeenAt: now },
          $setOnInsert: { _id: new ObjectId(), createdAt: now },
        },
        upsert: true,
      },
    })),
    { ordered: false },
  );
}

async function shareByJobType(category: string, notes: ReviewNote[]) {
  const rules = new Map<string, ReviewNote>();
  for (const n of notes) if (n.lesson) rules.set(keyOf(n.lesson), n);
  if (!rules.size) return;
  const { sharedLessons } = await collections();
  const now = new Date();
  await sharedLessons.bulkWrite(
    [...rules].map(([key, n]) => ({
      updateOne: {
        filter: { category, key },
        update: {
          $inc: { count: 1 },
          $set: { lastSeenAt: now, kind: n.kind, lesson: n.lesson! },
          $setOnInsert: { _id: new ObjectId(), firstSeenAt: now },
        },
        upsert: true,
      },
    })),
    { ordered: false },
  );
}

/**
 * After a letter is written: what the first draft got wrong (even if the
 * rewrite fixed it) and what the user was shown.
 */
export async function learnFromLetter(userId: ObjectId, category: string, first: ReviewNote[] | null, final: ReviewNote[] | null) {
  const all = [...(first ?? []), ...(final ?? [])];
  await Promise.all([
    quietly("stats", () => Promise.all([countStats(byKind(first ?? []), "first"), countStats(byKind(final ?? []), "final")])),
    quietly("user", () => rememberForUser(userId, byKind(all))),
    quietly("shared", () => shareByJobType(category, all)),
  ]);
}

/** The user pressed Fix, or checked an edited letter again. */
export async function learnFromEdit(userId: ObjectId, category: string, notes: ReviewNote[], stage: "fixed" | "recheck") {
  await Promise.all([
    quietly("stats", () => countStats(byKind(notes), stage)),
    quietly("user", () => rememberForUser(userId, byKind(notes))),
    quietly("shared", () => shareByJobType(category, notes)),
  ]);
}

/** Shared rules per job type change slowly; cache them for ten minutes. */
const sharedCache = new Map<string, { at: number; rules: string[] }>();
async function sharedRules(category: string): Promise<string[]> {
  const hit = sharedCache.get(category);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.rules;
  const { sharedLessons } = await collections();
  const [forType, overall] = await Promise.all([
    sharedLessons.find({ category }).sort({ count: -1, lastSeenAt: -1 }).limit(SHARED_FOR_TYPE).toArray(),
    sharedLessons.find({ category: { $ne: category } }).sort({ count: -1, lastSeenAt: -1 }).limit(SHARED_OVERALL * 3).toArray(),
  ]);
  const seen = new Set(forType.map((l) => l.key));
  const rules = [...forType.map((l) => l.lesson)];
  for (const l of overall) {
    if (rules.length >= SHARED_FOR_TYPE + SHARED_OVERALL || seen.has(l.key)) continue;
    seen.add(l.key);
    rules.push(l.lesson);
  }
  sharedCache.set(category, { at: Date.now(), rules });
  return rules;
}

/**
 * The <past_problems> block for the writer: rules learned from letters for this
 * kind of job, then this user's own repeated problems. Null if there are none yet.
 */
export async function lessonsFor(userId: ObjectId, category: string): Promise<string | null> {
  try {
    const { lessons } = await collections();
    const [shared, mine] = await Promise.all([
      sharedRules(category),
      lessons.find({ userId, count: { $gte: PERSONAL_MIN } }).sort({ count: -1, lastSeenAt: -1 }).limit(5).toArray(),
    ]);
    const lines: string[] = [];
    if (shared.length) {
      lines.push("Rules learned from reviews of earlier letters for jobs like this one:");
      for (const r of shared) lines.push(`- ${r}`);
    }
    if (mine.length) {
      lines.push("This candidate's earlier letters were flagged for:");
      for (const l of mine) {
        const last = l.examples.at(-1);
        lines.push(`- ${KIND_REMINDER[l.kind]} (${l.count} times)${last ? ` Last review said: "${last.note}"` : ""}`);
      }
    }
    return lines.length ? `<past_problems>\n${lines.join("\n")}\n</past_problems>` : null;
  } catch (err) {
    console.warn(JSON.stringify({ event: "lessons_failed", what: "read", error: err instanceof Error ? err.message : String(err) }));
    return null;
  }
}

/** Operator view (admin metrics): problems by kind and stage, and the top shared rules per job type. */
export async function reviewProblemStats() {
  const { reviewStats, sharedLessons } = await collections();
  const [byStage, rules] = await Promise.all([
    reviewStats
      .aggregate<{ _id: { kind: string; stage: string }; n: number }>([
        { $match: { day: { $gte: utcDay(new Date(Date.now() - 14 * DAY)) } } },
        { $group: { _id: { kind: "$kind", stage: "$stage" }, n: { $sum: "$count" } } },
        { $sort: { n: -1 } },
      ])
      .toArray(),
    sharedLessons.find({}, { projection: { _id: 0, key: 0 } }).sort({ count: -1 }).limit(30).toArray(),
  ]);
  return { last14Days: byStage.map((r) => ({ kind: r._id.kind, stage: r._id.stage, count: r.n })), topSharedRules: rules };
}
