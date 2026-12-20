import { NextResponse, type NextRequest } from "next/server";
import { loadApplication, publicPrep } from "@/lib/application-context";
import { prepareInterview } from "@/lib/apply-ai";
import { collections } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { isPaid } from "@/lib/plans";
import { aiRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";
import { assertFairUse, recordUse } from "@/lib/usage";

/**
 * Pro: likely interview questions for this job with answers from the resume,
 * honest answers for the gaps, and questions to ask. Each call prepares it
 * again (after a resume change, say) and keeps the newest.
 */
export const POST = handle(async (request: NextRequest, ctx: RouteContext<"/api/applications/[id]/prep">) => {
  const user = await requireUser(request);
  await aiRateLimit(request, user);
  if (!isPaid(user)) throw new ApiError(403, "pro_only", "Interview prep comes with Pro.");
  const { id } = await ctx.params;
  const { row, job, analysis, resume } = await loadApplication(user, id);
  if (!analysis || !resume) {
    throw new ApiError(404, "no_match", "The resume or fit check behind this letter was removed. Check your fit for this job again, then come back.");
  }

  await assertFairUse(user);
  const prep = await prepareInterview({
    resume: resume.parsed,
    job: { title: job.title, company: job.company, description: job.description },
    met: analysis.met,
    gaps: analysis.gaps,
  });
  await recordUse(user._id, null, 1);

  const { applications } = await collections();
  const saved = { ...prep, createdAt: new Date() };
  await applications.updateOne({ _id: row._id, userId: user._id }, { $set: { prep: saved } });
  return NextResponse.json({ prep: publicPrep(saved) }, { status: 201 });
});
