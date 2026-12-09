import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { z } from "zod";
import { collections, type AnalysisDoc, type DraftDoc, type UserDoc } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { otherCompanies } from "@/lib/draft-edit";
import { jobCategory } from "@/lib/job-category";
import { learnFromEdit, learnFromLetter, lessonsFor } from "@/lib/lessons";
import { writeLetter, type LetterInput } from "@/lib/job-ai";
import { flushMeter } from "@/lib/meter";
import { limitsFor } from "@/lib/plans";
import { aiRateLimit } from "@/lib/rate-limit";
import { TONES, type Tone } from "@/lib/schemas";
import { publicDraft } from "@/lib/serialize";
import { requireUser } from "@/lib/session";
import { assertCanUse, recordUse, usageSummary } from "@/lib/usage";

const Body = z.object({
  analysisId: z.string().refine(ObjectId.isValid),
  tone: z.enum(TONES),
});

/** A letter can take a while: write, review, and sometimes one rewrite and a second review (NFR-1 target for first words: under 30 s). */
export const maxDuration = 120;

const NDJSON = "application/x-ndjson";

/**
 * FR-11 / FR-12: write a letter from an analysis. Each call is a new version (regenerate);
 * earlier versions stay, up to the plan's letterVersions, and the answer lists them all.
 *
 * NFR-1: send "Accept: application/x-ndjson" to get the letter as it's written,
 * one JSON object per line:
 *   {"type":"text","text":"<the next part of the letter>"}   many times
 *   {"type":"checking"}   the letter is written; it's being reviewed
 *   {"type":"restart"}   a check failed and the letter starts over from empty
 *   {"type":"done","draft":{...},"usage":{...}}
 *   {"type":"error","error":{"code","message"}}
 * Checks that can fail before writing starts (sign-in, limits, tone) still
 * answer with an ordinary JSON error and status code.
 */
export const POST = handle(async (request: Request) => {
  const user = await requireUser(request);
  await aiRateLimit(request, user);
  const { analysisId, tone } = Body.parse(await request.json());

  if (!limitsFor(user).tones.includes(tone)) {
    throw new ApiError(403, "tone_locked", "Friendly and Concise tones come with Pro. Free letters use the Professional tone.");
  }

  const { analyses, jobPosts, resumes } = await collections();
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
  const category = jobCategory(job.title);
  const input: LetterInput = {
    resume: resume.parsed,
    job: { title: job.title, company: job.company, description: job.description, tone: job.tone },
    met: analysis.met,
    gaps: analysis.gaps,
    tone,
    rules: user.letterRules ?? null,
    otherCompanies: await otherCompanies(user._id, job._id),
    lessons: await lessonsFor(user._id, category),
  };

  if (!(request.headers.get("accept") ?? "").includes(NDJSON)) {
    const result = await save(user, analysis, tone, category, await writeLetter(input));
    return NextResponse.json(result, { status: 201 });
  }

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: object) => controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      let sent = 0;
      try {
        const out = await writeLetter(input, {
          onLetter: (soFar) => {
            send({ type: "text", text: soFar.slice(sent) });
            sent = soFar.length;
          },
          onRestart: () => {
            sent = 0;
            send({ type: "restart" });
          },
          onChecking: () => send({ type: "checking" }),
        });
        send({ type: "done", ...(await save(user, analysis, tone, category, out)) });
      } catch (err) {
        if (!(err instanceof ApiError)) console.error(err);
        const e = err instanceof ApiError ? err : new ApiError(500, "server_error", "Something went wrong on our side. Please try again.");
        send({ type: "error", error: { code: e.code, message: e.message } });
      } finally {
        // The response outlives handle(), so its AI usage is saved here (NFR-4).
        await flushMeter();
        controller.close();
      }
    },
  });
  return new Response(body, {
    status: 200,
    headers: { "content-type": `${NDJSON}; charset=utf-8`, "cache-control": "no-store", "x-accel-buffering": "no" },
  });
});

/** NFR-3: a credit is used only once the letter exists. */
async function save(user: UserDoc, analysis: AnalysisDoc, tone: Tone, category: string, out: Awaited<ReturnType<typeof writeLetter>>) {
  await recordUse(user._id, "drafts", out.attempts);
  await learnFromLetter(user._id, category, out.firstReview, out.review);
  if (out.autoFixed.length) await learnFromEdit(user._id, category, out.autoFixed, "fixed");
  const { drafts } = await collections();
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
    review: out.review,
    aiEdits: 0,
    version: (last?.version ?? 0) + 1,
    createdAt: now,
    updatedAt: now,
  };
  await drafts.insertOne(doc);
  // Keep the newest versions up to the plan's limit; only the oldest beyond it go.
  const keep = limitsFor(user).letterVersions;
  const all = await drafts.find({ analysisId: analysis._id, userId: user._id }).sort({ version: -1 }).toArray();
  const extra = all.slice(keep).map((d) => d._id);
  if (extra.length) await drafts.deleteMany({ _id: { $in: extra } });
  return { draft: publicDraft(doc), versions: all.slice(0, keep).map(publicDraft), usage: await usageSummary(user) };
}

const ListQuery = z.object({ analysisId: z.string().refine(ObjectId.isValid) });

/** The saved letter versions for one analysis, newest first. No credit used. */
export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  const { analysisId } = ListQuery.parse(Object.fromEntries(new URL(request.url).searchParams));
  const { drafts } = await collections();
  const list = await drafts
    .find({ analysisId: new ObjectId(analysisId), userId: user._id })
    .sort({ version: -1 })
    .toArray();
  return NextResponse.json({ versions: list.map(publicDraft) });
});
