import { ObjectId } from "mongodb";
import { jobCategory } from "./job-category";
import { collections, type DraftDoc, type UserDoc } from "./db";
import { ApiError } from "./http";
import type { ReviewInput } from "./job-ai";
import { aiRateLimit } from "./rate-limit";
import type { ReviewNote } from "./schemas";
import { publicDraft } from "./serialize";
import { assertFairUse, recordUse } from "./usage";

/** Fixes and re-checks per letter. Enough to polish one; a new version starts again. */
export const MAX_AI_EDITS = 10;

/** Company names from the user's other job posts, so the review can catch one left in this letter. */
export async function otherCompanies(userId: ObjectId, jobPostId: ObjectId): Promise<string[]> {
  const { jobPosts } = await collections();
  const names = await jobPosts.distinct("company", { userId, _id: { $ne: jobPostId } });
  return names.filter((n): n is string => typeof n === "string" && n.trim().length > 2).slice(0, 200);
}

/**
 * Loads a saved letter with what its review needs, after the checks every
 * letter edit shares: rate limit, fair use and the per-letter cap.
 */
export async function loadForEdit(request: Request, user: UserDoc, id: string) {
  await aiRateLimit(request, user);
  if (!ObjectId.isValid(id)) throw new ApiError(404, "not_found", "This letter was removed. Write a new one.");
  const { drafts, analyses, jobPosts, resumes } = await collections();
  const draft = await drafts.findOne({ _id: new ObjectId(id), userId: user._id });
  if (!draft) throw new ApiError(404, "not_found", "This letter was removed. Write a new one.");
  if ((draft.aiEdits ?? 0) >= MAX_AI_EDITS) {
    throw new ApiError(429, "edits_used", "You've used all the fixes for this letter. Edit it yourself, or write a new version.");
  }
  await assertFairUse(user);

  const analysis = await analyses.findOne({ _id: draft.analysisId, userId: user._id });
  const [job, resume] = analysis
    ? await Promise.all([jobPosts.findOne({ _id: analysis.jobPostId, userId: user._id }), resumes.findOne({ _id: analysis.resumeId, userId: user._id })])
    : [null, null];
  if (!analysis || !job || !resume) throw new ApiError(404, "not_found", "This job or resume was removed. Open the job again.");

  const base: Omit<ReviewInput, "letter"> = {
    resume: resume.parsed,
    job: { title: job.title, company: job.company, description: job.description },
    met: analysis.met,
    gaps: analysis.gaps,
    rules: user.letterRules ?? null,
    otherCompanies: await otherCompanies(user._id, job._id),
    applySteps: job.applySteps ?? [],
  };
  return { draft, base, category: jobCategory(job.title) };
}

/** Saves the new text and review, counts one AI action, and answers with the draft. */
export async function saveEdit(user: UserDoc, draft: DraftDoc, text: string, review: ReviewNote[] | null) {
  await recordUse(user._id, null, 1);
  const { drafts } = await collections();
  const updated = await drafts.findOneAndUpdate(
    { _id: draft._id, userId: user._id },
    {
      $set: { text, review, highlights: draft.highlights.filter((h) => text.includes(h.text)), updatedAt: new Date() },
      $inc: { aiEdits: 1 },
    },
    { returnDocument: "after" },
  );
  if (!updated) throw new ApiError(404, "not_found", "This letter was removed. Write a new one.");
  return { draft: publicDraft(updated), editsLeft: Math.max(0, MAX_AI_EDITS - (updated.aiEdits ?? 0)) };
}
