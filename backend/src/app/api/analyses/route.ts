import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { z } from "zod";
import { collections, type AnalysisDoc } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { matchResume } from "@/lib/job-ai";
import { publicAnalysis } from "@/lib/serialize";
import { aiRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";
import { assertCanUse, recordUse, usageSummary } from "@/lib/usage";

const Body = z.object({
  jobPostId: z.string().refine(ObjectId.isValid),
  resumeId: z.string().refine(ObjectId.isValid).optional(),
});

/** FR-9: score the user's resume against a job post. One analysis per resume version + job. */
export const POST = handle(async (request: Request) => {
  const user = await requireUser(request);
  await aiRateLimit(request, user);
  const body = Body.parse(await request.json());
  const { jobPosts, resumes, analyses } = await collections();

  const job = await jobPosts.findOne({ _id: new ObjectId(body.jobPostId), userId: user._id });
  if (!job) throw new ApiError(404, "not_found", "Job post not found. Open it again.");

  const resume = await resumes.findOne(
    body.resumeId ? { _id: new ObjectId(body.resumeId), userId: user._id } : { userId: user._id, isDefault: true },
  );
  if (!resume) throw new ApiError(409, "no_resume", "Upload your resume first.");
  if (!resume.reviewedAt) throw new ApiError(409, "resume_unreviewed", "Check your resume first, so we only use what's true.");

  const existing = await analyses.findOne({ resumeId: resume._id, jobPostId: job._id });
  if (existing && existing.resumeVersion.getTime() === resume.updatedAt.getTime()) {
    return NextResponse.json({ analysis: publicAnalysis(existing), usage: await usageSummary(user), cached: true });
  }

  await assertCanUse(user, "matchChecks");
  const result = await matchResume(resume.parsed, job);
  await recordUse(user._id, "matchChecks");

  const now = new Date();
  const doc: AnalysisDoc = {
    _id: existing?._id ?? new ObjectId(),
    userId: user._id,
    resumeId: resume._id,
    jobPostId: job._id,
    resumeVersion: resume.updatedAt,
    ...result,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await analyses.replaceOne({ resumeId: resume._id, jobPostId: job._id }, doc, { upsert: true });
  return NextResponse.json({ analysis: publicAnalysis(doc), usage: await usageSummary(user), cached: false }, { status: 201 });
});
