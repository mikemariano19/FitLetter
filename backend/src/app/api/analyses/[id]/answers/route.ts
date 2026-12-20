import { ObjectId } from "mongodb";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { answerQuestions } from "@/lib/apply-ai";
import { collections } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { aiRateLimit } from "@/lib/rate-limit";
import { MAX_ANSWERS, ScreeningQuestionSchema } from "@/lib/schemas";
import { publicAnalysis } from "@/lib/serialize";
import { requireUser } from "@/lib/session";
import { assertFairUse, recordUse } from "@/lib/usage";

const Body = z.object({
  /** One more question to answer (from the application form, say). Without it: the post's own questions. */
  question: ScreeningQuestionSchema.optional(),
  /** Write the answer to this question again. */
  redo: z.string().max(20).optional(),
});

/**
 * Answers to the employer's questions, from resume facts only. The post's
 * questions are answered together, once; the user can add their own, up to
 * MAX_ANSWERS per job. Every plan; uses one AI action each time.
 */
export const POST = handle(async (request: NextRequest, ctx: RouteContext<"/api/analyses/[id]/answers">) => {
  const user = await requireUser(request);
  await aiRateLimit(request, user);
  const { id } = await ctx.params;
  if (!ObjectId.isValid(id)) throw new ApiError(404, "not_found", "Check your fit for this job first.");
  const body = Body.parse(await request.json().catch(() => ({})));

  const { analyses, jobPosts, resumes } = await collections();
  const analysis = await analyses.findOne({ _id: new ObjectId(id), userId: user._id });
  if (!analysis) throw new ApiError(404, "not_found", "Check your fit for this job first.");
  const existing = analysis.answers ?? [];

  const [job, resume] = await Promise.all([
    jobPosts.findOne({ _id: analysis.jobPostId, userId: user._id }),
    resumes.findOne({ _id: analysis.resumeId, userId: user._id }),
  ]);
  if (!job || !resume) throw new ApiError(404, "not_found", "This job or resume was removed. Open the job again.");
  if (resume.updatedAt.getTime() !== analysis.resumeVersion.getTime()) {
    throw new ApiError(409, "analysis_stale", "Your resume changed since this check. Check your fit again first.");
  }

  const redo = body.redo ? existing.find((a) => a.id === body.redo) : undefined;
  if (body.redo && !redo) throw new ApiError(404, "not_found", "That answer was removed.");
  let ask: { question: string; fromPost: boolean }[];
  if (redo) {
    ask = [{ question: redo.question, fromPost: redo.fromPost }];
  } else if (body.question) {
    if (existing.some((a) => a.question.trim().toLowerCase() === body.question!.toLowerCase())) {
      throw new ApiError(409, "already_answered", "You already have an answer to this question below.");
    }
    if (existing.length >= MAX_ANSWERS) {
      throw new ApiError(409, "answers_full", `You can keep ${MAX_ANSWERS} answers per job. Remove one to add another.`);
    }
    ask = [{ question: body.question, fromPost: false }];
  } else {
    // The post's own questions, once.
    if (analysis.answers) return NextResponse.json({ analysis: publicAnalysis(analysis), cached: true });
    ask = (job.questions ?? []).slice(0, MAX_ANSWERS).map((question) => ({ question, fromPost: true }));
    if (!ask.length) {
      const updated = await analyses.findOneAndUpdate({ _id: analysis._id }, { $set: { answers: [], updatedAt: new Date() } }, { returnDocument: "after" });
      return NextResponse.json({ analysis: publicAnalysis(updated!), cached: false });
    }
  }

  await assertFairUse(user);
  const written = await answerQuestions({
    resume: resume.parsed,
    job: { title: job.title, company: job.company, description: job.description },
    met: analysis.met,
    gaps: analysis.gaps,
    questions: ask.map((a) => a.question),
  });
  await recordUse(user._id, null, 1);

  const fromPost = new Map(ask.map((a) => [a.question, a.fromPost]));
  const fresh = written.map((w, i) => ({ ...w, id: redo?.id ?? `q${Date.now().toString(36)}${i}`, fromPost: fromPost.get(w.question) ?? false }));
  const answers = redo ? existing.map((a) => (a.id === redo.id ? (fresh[0] ?? a) : a)) : [...existing, ...fresh];
  const updated = await analyses.findOneAndUpdate({ _id: analysis._id }, { $set: { answers, updatedAt: new Date() } }, { returnDocument: "after" });
  return NextResponse.json({ analysis: publicAnalysis(updated!), cached: false }, { status: 201 });
});

const Remove = z.object({ answerId: z.string().max(20) });

/** Removes one answer, to make room for another. No AI. */
export const DELETE = handle(async (request: NextRequest, ctx: RouteContext<"/api/analyses/[id]/answers">) => {
  const user = await requireUser(request);
  const { id } = await ctx.params;
  if (!ObjectId.isValid(id)) throw new ApiError(404, "not_found", "Check your fit for this job first.");
  const { answerId } = Remove.parse(Object.fromEntries(new URL(request.url).searchParams));
  const { analyses } = await collections();
  const updated = await analyses.findOneAndUpdate(
    { _id: new ObjectId(id), userId: user._id },
    { $pull: { answers: { id: answerId } }, $set: { updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!updated) throw new ApiError(404, "not_found", "Check your fit for this job first.");
  return NextResponse.json({ analysis: publicAnalysis(updated) });
});
