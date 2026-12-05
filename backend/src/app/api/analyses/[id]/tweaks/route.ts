import { ObjectId } from "mongodb";
import { NextResponse, type NextRequest } from "next/server";
import { collections } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { isPaid } from "@/lib/plans";
import { publicAnalysis } from "@/lib/serialize";
import { aiRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";
import { suggestTweaks } from "@/lib/tweaks-ai";
import { assertCanUse, recordUse } from "@/lib/usage";

/** FR-15 (Pro): 2–3 resume changes for this job. Generated once per analysis. */
export const POST = handle(async (request: NextRequest, ctx: RouteContext<"/api/analyses/[id]/tweaks">) => {
  const user = await requireUser(request);
  await aiRateLimit(request, user);
  if (!isPaid(user)) throw new ApiError(403, "pro_only", "Resume tweaks come with Pro.");
  const { id } = await ctx.params;
  if (!ObjectId.isValid(id)) throw new ApiError(404, "not_found", "Check your fit for this job first.");
  const { analyses, jobPosts, resumes } = await collections();
  const analysis = await analyses.findOne({ _id: new ObjectId(id), userId: user._id });
  if (!analysis) throw new ApiError(404, "not_found", "Check your fit for this job first.");
  if (analysis.tweaks) return NextResponse.json({ analysis: publicAnalysis(analysis), cached: true });

  const [job, resume] = await Promise.all([
    jobPosts.findOne({ _id: analysis.jobPostId, userId: user._id }),
    resumes.findOne({ _id: analysis.resumeId, userId: user._id }),
  ]);
  if (!job || !resume) throw new ApiError(404, "not_found", "This job or resume was removed. Open the job again.");
  if (resume.updatedAt.getTime() !== analysis.resumeVersion.getTime()) {
    throw new ApiError(409, "analysis_stale", "Your resume changed since this check. Check your fit again first.");
  }

  // Paid plans have no draft cap, so this only applies the 300-action fair-use cap.
  await assertCanUse(user, "drafts");
  const tweaks = await suggestTweaks({ resume: resume.parsed, job, met: analysis.met, gaps: analysis.gaps });
  await recordUse(user._id, null, 1);

  const withIds = tweaks.map((t, i) => ({ ...t, id: `t${i + 1}`, applied: false }));
  const updated = await analyses.findOneAndUpdate(
    { _id: analysis._id },
    { $set: { tweaks: withIds, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  return NextResponse.json({ analysis: publicAnalysis(updated!), cached: false }, { status: 201 });
});
