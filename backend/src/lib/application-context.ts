import { ObjectId } from "mongodb";
import { collections, type UserDoc } from "./db";
import { ApiError } from "./http";
import type { InterviewPrep, MessageKind, SavedMessage } from "./schemas";

/**
 * One tracked job with what its messages and interview prep are built from:
 * the job post, the letter sent, and (through the letter) the match and resume.
 * The match and resume may be gone; callers decide whether they need them.
 */
export async function loadApplication(user: UserDoc, id: string) {
  if (!ObjectId.isValid(id)) throw new ApiError(404, "not_found", "That application wasn't found.");
  const { applications, jobPosts, drafts, analyses, resumes } = await collections();
  const row = await applications.findOne({ _id: new ObjectId(id), userId: user._id });
  if (!row) throw new ApiError(404, "not_found", "That application wasn't found.");
  const job = await jobPosts.findOne({ _id: row.jobPostId, userId: user._id });
  if (!job) throw new ApiError(404, "not_found", "This job post was removed, so we can't write for it.");
  const draft = row.draftId ? await drafts.findOne({ _id: row.draftId, userId: user._id }) : null;
  const analysis = draft ? await analyses.findOne({ _id: draft.analysisId, userId: user._id }) : null;
  const resume = analysis ? await resumes.findOne({ _id: analysis.resumeId, userId: user._id }) : null;
  return { row, job, analysis, resume };
}

export function publicMessages(m: Partial<Record<MessageKind, SavedMessage>> | undefined) {
  const one = (s: SavedMessage | undefined) => (s ? { subject: s.subject, text: s.text, createdAt: s.createdAt.toISOString() } : null);
  return { follow_up: one(m?.follow_up), thank_you: one(m?.thank_you) };
}

export function publicPrep(p: InterviewPrep | null | undefined) {
  return p ? { questions: p.questions, gaps: p.gaps, toAsk: p.toAsk, createdAt: p.createdAt.toISOString() } : null;
}
