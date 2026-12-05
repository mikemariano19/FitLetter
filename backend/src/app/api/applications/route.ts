import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { collections, type ApplicationDoc } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { limitsFor } from "@/lib/plans";
import { ApplicationCreateSchema } from "@/lib/schemas";
import { publicApplication } from "@/lib/serialize";
import { requireUser } from "@/lib/session";
import { CONFIRM_DELAY_MS } from "@/lib/tracker";
import { recordCopy } from "@/lib/usage";

/** FR-17/18: every tracker row, newest activity first. The panel filters by status. */
export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  const { applications, jobPosts } = await collections();
  const rows = await applications.find({ userId: user._id }).sort({ updatedAt: -1 }).limit(1000).toArray();
  const jobs = await jobPosts.find({ _id: { $in: rows.map((r) => r.jobPostId) } }).toArray();
  const byId = new Map(jobs.map((j) => [j._id.toHexString(), j]));
  return NextResponse.json({
    applications: rows.map((r) => publicApplication(r, byId.get(r.jobPostId.toHexString()) ?? null)),
    limit: limitsFor(user).trackerEntries,
  });
});

/**
 * FR-16: copying a letter saves its job as Drafted. One row per job: copying
 * again keeps the row's status and notes and only refreshes the letter.
 */
export const POST = handle(async (request: Request) => {
  const user = await requireUser(request);
  const { draftId, letterText } = ApplicationCreateSchema.parse(await request.json());
  // The panel saves to the tracker each time a letter is copied.
  await recordCopy(user._id);
  const { applications, drafts, analyses, jobPosts } = await collections();

  const draft = await drafts.findOne({ _id: new ObjectId(draftId), userId: user._id });
  if (!draft) throw new ApiError(404, "not_found", "That letter wasn't found.");
  const analysis = await analyses.findOne({ _id: draft.analysisId, userId: user._id });
  if (!analysis) throw new ApiError(404, "not_found", "That letter's job wasn't found.");
  const job = await jobPosts.findOne({ _id: analysis.jobPostId, userId: user._id });

  const now = new Date();
  const existing = await applications.findOneAndUpdate(
    { userId: user._id, jobPostId: analysis.jobPostId },
    { $set: { draftId: draft._id, letterText, updatedAt: now } },
    { returnDocument: "after" },
  );
  if (existing) return NextResponse.json({ application: publicApplication(existing, job), created: false });

  const cap = limitsFor(user).trackerEntries;
  if (cap !== null && (await applications.countDocuments({ userId: user._id })) >= cap) {
    throw new ApiError(
      403,
      "tracker_full",
      `Your tracker is full. Free keeps ${cap} jobs. Remove one you no longer need, or upgrade to Pro to track as many as you like.`,
    );
  }

  const doc: ApplicationDoc = {
    _id: new ObjectId(),
    userId: user._id,
    jobPostId: analysis.jobPostId,
    draftId: draft._id,
    letterText,
    status: "drafted",
    notes: "",
    appliedAt: null,
    confirmAt: new Date(now.getTime() + CONFIRM_DELAY_MS),
    createdAt: now,
    updatedAt: now,
  };
  try {
    await applications.insertOne(doc);
  } catch (err) {
    // Two copies at once: the other request created the row first.
    if ((err as { code?: number }).code !== 11000) throw err;
    const row = await applications.findOne({ userId: user._id, jobPostId: analysis.jobPostId });
    if (row) return NextResponse.json({ application: publicApplication(row, job), created: false });
    throw err;
  }
  return NextResponse.json({ application: publicApplication(doc, job), created: true }, { status: 201 });
});
