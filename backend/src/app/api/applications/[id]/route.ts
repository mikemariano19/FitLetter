import { ObjectId } from "mongodb";
import { NextResponse, type NextRequest } from "next/server";
import { publicMessages, publicPrep } from "@/lib/application-context";
import { collections } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { ApplicationPatchSchema } from "@/lib/schemas";
import { publicApplication } from "@/lib/serialize";
import { DAY, FOLLOW_UP_DAYS } from "@/lib/tracker";
import { requireUser } from "@/lib/session";

type Ctx = RouteContext<"/api/applications/[id]">;

async function applicationId(ctx: Ctx): Promise<ObjectId> {
  const { id } = await ctx.params;
  if (!ObjectId.isValid(id)) throw new ApiError(404, "not_found", "That application wasn't found.");
  return new ObjectId(id);
}

/** One tracker row plus the letter the user copied. */
export const GET = handle(async (request: NextRequest, ctx: Ctx) => {
  const user = await requireUser(request);
  const { applications, jobPosts } = await collections();
  const row = await applications.findOne({ _id: await applicationId(ctx), userId: user._id });
  if (!row) throw new ApiError(404, "not_found", "That application wasn't found.");
  const job = await jobPosts.findOne({ _id: row.jobPostId, userId: user._id });
  return NextResponse.json({
    application: publicApplication(row, job),
    letterText: row.letterText,
    messages: publicMessages(row.messages),
    prep: publicPrep(row.prep),
  });
});

/**
 * FR-17: change status or notes. The first move to Applied stamps the date and
 * sets a follow-up reminder for two weeks later; the panel shows it only while
 * the job is still at Applied.
 */
export const PATCH = handle(async (request: NextRequest, ctx: Ctx) => {
  const user = await requireUser(request);
  const _id = await applicationId(ctx);
  const patch = ApplicationPatchSchema.parse(await request.json());
  const { applications, jobPosts } = await collections();
  const now = new Date();

  const set: Record<string, unknown> = { updatedAt: now };
  if (patch.status !== undefined) set.status = patch.status;
  if (patch.notes !== undefined) set.notes = patch.notes;
  if (patch.followedUp) {
    set.followedUpAt = now;
    set.followUpAt = new Date(now.getTime() + FOLLOW_UP_DAYS * DAY);
  }
  if (patch.confirmAt !== undefined) set.confirmAt = patch.confirmAt === null ? null : new Date(patch.confirmAt);
  if (patch.followUpAt !== undefined) set.followUpAt = patch.followUpAt === null ? null : new Date(patch.followUpAt);
  const row = await applications.findOneAndUpdate({ _id, userId: user._id }, { $set: set }, { returnDocument: "after" });
  if (!row) throw new ApiError(404, "not_found", "That application wasn't found.");

  if (patch.status && patch.status !== "drafted" && !row.appliedAt) {
    const extra: { appliedAt: Date; followUpAt?: Date } = { appliedAt: now };
    if (patch.followUpAt === undefined) {
      extra.followUpAt = new Date(now.getTime() + FOLLOW_UP_DAYS * DAY);
    }
    Object.assign(row, extra);
    await applications.updateOne({ _id }, { $set: extra });
  }
  const job = await jobPosts.findOne({ _id: row.jobPostId, userId: user._id });
  return NextResponse.json({ application: publicApplication(row, job) });
});

/** Frees a tracker spot. The job post, match and letters stay. */
export const DELETE = handle(async (request: NextRequest, ctx: Ctx) => {
  const user = await requireUser(request);
  const { applications } = await collections();
  const res = await applications.deleteOne({ _id: await applicationId(ctx), userId: user._id });
  if (res.deletedCount === 0) throw new ApiError(404, "not_found", "That application wasn't found.");
  return new Response(null, { status: 204 });
});
