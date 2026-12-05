import type { ObjectId } from "mongodb";
import { collections, type ApplicationDoc, type ApplicationStatus, type JobPostDoc } from "./db";

export const DAY = 86_400_000;
/** No reply this long after applying: remind the user to follow up. */
export const FOLLOW_UP_DAYS = 14;
/** After a letter is copied, wait this long before asking whether it was sent. */
export const CONFIRM_DELAY_MS = 10 * 60_000;
/** Calendar events kept per tracked job. */
export const MAX_EVENTS = 20;

/**
 * Similar-application check. Job seekers who send their resume to every post
 * forget what they already applied to, and applying twice to the same company
 * and role reads as spam to the employer. This compares a job with the ones in
 * the user's tracker using plain text matching: no AI call, no credit used.
 */
export type SimilarKind = "same_post" | "same_role" | "same_company" | "similar_post";

export interface SimilarApplication {
  applicationId: string;
  kind: SimilarKind;
  title: string;
  company: string | null;
  status: ApplicationStatus;
  appliedAt: string | null;
  createdAt: string;
}

interface JobText {
  id?: ObjectId;
  contentHash?: string;
  title: string | null;
  company: string | null;
  description: string;
}

const COMPANY_NOISE = new Set([
  "the", "inc", "incorporated", "corp", "corporation", "co", "company", "ltd", "limited", "llc", "opc",
  "phils", "philippines", "ph", "pte", "pty", "group", "holdings",
]);
const TITLE_NOISE = new Set([
  "a", "an", "the", "and", "or", "of", "for", "to", "in", "at", "with", "on",
  "remote", "wfh", "home", "based", "onsite", "hybrid", "part", "full", "time", "parttime", "fulltime",
  "urgent", "hiring", "needed", "wanted", "position", "job", "opening", "role",
]);

const words = (s: string) => s.toLowerCase().normalize("NFKD").match(/[a-z0-9]+/g) ?? [];

export function normalizeCompany(s: string | null): string {
  return words(s ?? "").filter((w) => !COMPANY_NOISE.has(w)).join(" ");
}

function titleSet(s: string | null): Set<string> {
  return new Set(words(s ?? "").filter((w) => !TITLE_NOISE.has(w)));
}

/** Four-word runs of the description: reposts and copies share most of them. */
function shingles(s: string): Set<string> {
  const w = words(s);
  const out = new Set<string>();
  for (let i = 0; i + 4 <= w.length; i++) out.add(w.slice(i, i + 4).join(" "));
  return out;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let both = 0;
  for (const x of a) if (b.has(x)) both++;
  return both / (a.size + b.size - both);
}

function sameCompany(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.length >= 4 && (long.startsWith(`${short} `) || long.endsWith(` ${short}`));
}

/** How a past job relates to this one, strongest first, or null when it doesn't. */
export function compareJobs(job: JobText, past: JobText): { kind: SimilarKind; score: number } | null {
  if ((job.id && past.id && job.id.equals(past.id)) || (job.contentHash && job.contentHash === past.contentHash)) {
    return { kind: "same_post", score: 1 };
  }
  const desc = jaccard(shingles(job.description), shingles(past.description));
  if (desc >= 0.6) return { kind: "same_post", score: 0.9 + desc / 10 };
  const company = sameCompany(normalizeCompany(job.company), normalizeCompany(past.company));
  const title = jaccard(titleSet(job.title), titleSet(past.title));
  if (company && title >= 0.5) return { kind: "same_role", score: 0.8 + title / 10 };
  if (!job.company && !past.company && title >= 0.8 && desc >= 0.3) return { kind: "same_role", score: 0.7 + desc / 10 };
  if (company) return { kind: "same_company", score: 0.5 };
  if (desc >= 0.35) return { kind: "similar_post", score: 0.3 + desc / 10 };
  return null;
}

/** The user's tracked jobs most like this one, at most three. */
export async function findSimilar(userId: ObjectId, job: JobText): Promise<SimilarApplication[]> {
  const { applications, jobPosts } = await collections();
  const rows: ApplicationDoc[] = await applications
    .find({ userId }, { projection: { letterText: 0, notes: 0 } })
    .sort({ updatedAt: -1 })
    .limit(500)
    .toArray();
  if (rows.length === 0) return [];
  const posts = await jobPosts
    .find(
      { _id: { $in: rows.map((r) => r.jobPostId) }, userId },
      { projection: { title: 1, company: 1, description: 1, contentHash: 1 } },
    )
    .toArray();
  const byId = new Map(posts.map((p) => [p._id.toHexString(), p as Pick<JobPostDoc, "_id" | "title" | "company" | "description" | "contentHash">]));

  const hits: (SimilarApplication & { score: number })[] = [];
  for (const r of rows) {
    const p = byId.get(r.jobPostId.toHexString());
    if (!p) continue;
    const match = compareJobs(job, { id: p._id, contentHash: p.contentHash, title: p.title, company: p.company, description: p.description });
    if (!match) continue;
    hits.push({
      applicationId: r._id.toHexString(),
      kind: match.kind,
      score: match.score,
      title: p.title,
      company: p.company,
      status: r.status,
      appliedAt: r.appliedAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    });
  }
  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, 3).map((h) => {
    const rest: SimilarApplication & { score?: number } = { ...h };
    delete rest.score;
    return rest;
  });
}
