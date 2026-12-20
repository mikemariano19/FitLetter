import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { z } from "zod";
import { collections, type AnalysisDoc, type DraftDoc, type UserDoc } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { otherCompanies } from "@/lib/draft-edit";
import { jobCategory } from "@/lib/job-category";
import { learnFromLetter, lessonsFor } from "@/lib/lessons";
import { polishLetter, writeLetter, type LetterInput } from "@/lib/job-ai";
import { flushMeter } from "@/lib/meter";
import { limitsFor } from "@/lib/plans";
import { aiRateLimit } from "@/lib/rate-limit";
import { TONES, type ReviewNote, type Tone } from "@/lib/schemas";
import { publicDraft } from "@/lib/serialize";
import { requireUser } from "@/lib/session";
import { assertCanUse, recordUse, usageSummary } from "@/lib/usage";

const Body = z.object({
  analysisId: z.string().refine(ObjectId.isValid),
  tone: z.enum(TONES),
});

/** One write, then review, fix and a second review after the letter is shown (NFR-1 target for first words: under 30 s). */
export const maxDuration = 180;

const NDJSON = "application/x-ndjson";

/**
 * FR-11 / FR-12: write a letter from an analysis. Each call is a new version (regenerate);
 * earlier versions stay, up to the plan's letterVersions, and the answer lists them all.
 *
 * NFR-1: send "Accept: application/x-ndjson" to get the letter as it's written,
 * one JSON object per line:
 *   {"type":"text","text":"<the next part of the letter>"}   many times
 *   {"type":"done","draft":{...},"usage":{...}}   the letter as written, saved; the credit is used
 *   {"type":"polished","draftId":"...","draft":{...}|null}   after "done": the letter reviewed and fixed in the
 *     background (draft null if nothing changed or the polish failed); the panel swaps it in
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
    applySteps: job.applySteps ?? [],
  };

  if (!(request.headers.get("accept") ?? "").includes(NDJSON)) {
    const out = await writeLetter(input);
    const polished = await polishLetter(input, out.letter);
    await learnFromLetter(user._id, category, polished.first, polished.final);
    const result = await save(user, analysis, tone, {
      ...out,
      letter: polished.letter,
      highlights: out.highlights.filter((h) => polished.letter.includes(h.text)),
      review: polished.final,
    });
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
        });
        const saved = await save(user, analysis, tone, { ...out, review: null });
        send({ type: "done", ...saved });
        // The letter is on screen; review and fix it, then swap in the result.
        const polished = await polishLetter(input, out.letter);
        await learnFromLetter(user._id, category, polished.first, polished.final);
        const { drafts } = await collections();
        const updated = await drafts.findOneAndUpdate(
          { _id: new ObjectId(saved.draft.id), userId: user._id },
          {
            $set: {
              text: polished.letter,
              review: polished.final,
              highlights: out.highlights.filter((h) => polished.letter.includes(h.text)),
              updatedAt: new Date(),
            },
          },
          { returnDocument: "after" },
        );
        const changed = updated && polished.letter !== out.letter;
        send({ type: "polished", draftId: saved.draft.id, draft: changed ? publicDraft(updated) : null });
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
async function save(user: UserDoc, analysis: AnalysisDoc, tone: Tone, out: Awaited<ReturnType<typeof writeLetter>> & { review: ReviewNote[] | null }) {
  await recordUse(user._id, "drafts", 1);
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
