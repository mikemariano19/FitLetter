import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { z } from "zod";
import { collections, type DraftDoc } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { writeLetter } from "@/lib/job-ai";
import { limitsFor } from "@/lib/plans";
import { TONES } from "@/lib/schemas";
import { publicDraft } from "@/lib/serialize";
import { requireUser } from "@/lib/session";
import { assertCanUse, recordUse, usageSummary } from "@/lib/usage";

const Body = z.object({
  analysisId: z.string().refine(ObjectId.isValid),
  tone: z.enum(TONES),
});

/** FR-11 / FR-12: write a letter from an analysis. Each call is a new version (regenerate). */
export const POST = handle(async (request: Request) => {
  const user = await requireUser(request);
  const { analysisId, tone } = Body.parse(await request.json());

  if (!limitsFor(user).tones.includes(tone)) {
    throw new ApiError(403, "tone_locked", "Friendly and Concise tones come with Pro. Free letters use the Professional tone.");
  }

  const { analyses, jobPosts, resumes, drafts } = await collections();
  const analysis = await analyses.findOne({ _id: new ObjectId(analysisId), userId: user._id });
  if (!analysis) throw new ApiError(404, "not_found", "Check your fit for this job first.");
  const [job, resume] = await Promise.all([
    jobPosts.findOne({ _id: analysis.jobPostId, userId: user._id }),
    resumes.findOne({ _id: analysis.resumeId, userId: user._id }),
  ]);
  if (!job || !resume) throw new ApiError(404, "not_found", "This job or resume was removed. Open the job again.");
  if (resume.updatedAt.getTime() !== analysis.resumeVersion.getTime()) {
    throw new ApiError(409, "analysis_stale", "Your resume changed since this check. Check your fit again first.");
  }

  await assertCanUse(user, "drafts");
  const out = await writeLetter({
    resume: resume.parsed,
    job: { title: job.title, company: job.company, description: job.description, tone: job.tone },
    met: analysis.met,
    gaps: analysis.gaps,
    tone,
  });
  await recordUse(user._id, "drafts", out.attempts);

  const last = await drafts.find({ analysisId: analysis._id }).sort({ version: -1 }).limit(1).next();
  const now = new Date();
  const doc: DraftDoc = {
    _id: new ObjectId(),
    userId: user._id,
    analysisId: analysis._id,
    tone,
    text: out.letter,
    sourcesUsed: out.sourcesUsed,
    highlights: out.highlights,
    warning: out.warning,
    version: (last?.version ?? 0) + 1,
    createdAt: now,
    updatedAt: now,
  };
  await drafts.insertOne(doc);
  return NextResponse.json({ draft: publicDraft(doc), usage: await usageSummary(user) }, { status: 201 });
});
