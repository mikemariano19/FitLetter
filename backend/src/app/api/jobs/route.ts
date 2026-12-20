import { createHash } from "node:crypto";
import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { collections, type JobPostDoc } from "@/lib/db";
import { handle } from "@/lib/http";
import { extractJob } from "@/lib/job-ai";
import { JobInputSchema } from "@/lib/schemas";
import { publicJob } from "@/lib/serialize";
import { aiRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";
import { assertCanUse, recordUse, recordUseQuietly } from "@/lib/usage";

/**
 * FR-7 / FR-8: store a job post read from the page (or pasted) and extract
 * its requirements once (§9.1). The same post again returns the cached copy.
 */
export const POST = handle(async (request: Request) => {
  const user = await requireUser(request);
  await aiRateLimit(request, user);
  const input = JobInputSchema.parse(await request.json());
  const contentHash = createHash("sha256").update(input.description.replace(/\s+/g, " ").trim()).digest("hex");

  const { jobPosts } = await collections();
  const cached = await jobPosts.findOne({ userId: user._id, contentHash });
  if (cached) {
    // Read before application steps existed: read them now, once. Never in the way if it fails.
    if (cached.applySteps === undefined) {
      try {
        const read = await extractJob({ ...input, description: cached.description });
        const set = { applySteps: read.applySteps, questions: read.questions, updatedAt: new Date() };
        await jobPosts.updateOne({ _id: cached._id }, { $set: set });
        Object.assign(cached, set);
        await recordUseQuietly(user._id);
      } catch (err) {
        console.warn(JSON.stringify({ event: "apply_steps_backfill_failed", error: err instanceof Error ? err.message : String(err) }));
      }
    }
    return NextResponse.json({ job: publicJob(cached) });
  }

  // Extraction is part of a match check; block it early when the user is out of checks.
  await assertCanUse(user, "matchChecks");
  const extracted = await extractJob(input);
  await recordUse(user._id, null);

  const now = new Date();
  const doc: JobPostDoc = {
    _id: new ObjectId(),
    userId: user._id,
    site: input.site,
    url: input.url,
    contentHash,
    title: input.title || extracted.title,
    company: input.company || extracted.company,
    location: input.location,
    description: input.description,
    meta: input.meta ?? {},
    requirements: extracted.requirements,
    niceToHave: extracted.niceToHave,
    tone: extracted.tone,
    applySteps: extracted.applySteps,
    questions: extracted.questions,
    createdAt: now,
    updatedAt: now,
  };
  // A concurrent request may have inserted the same post; keep the first.
  const saved = await jobPosts.findOneAndUpdate(
    { userId: user._id, contentHash },
    { $setOnInsert: doc },
    { upsert: true, returnDocument: "after" },
  );
  return NextResponse.json({ job: publicJob(saved ?? doc) }, { status: 201 });
});
