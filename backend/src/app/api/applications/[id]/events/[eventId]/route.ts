import { ObjectId } from "mongodb";
import { NextResponse, type NextRequest } from "next/server";
import { collections } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { publicApplication } from "@/lib/serialize";
import { requireUser } from "@/lib/session";

type Ctx = RouteContext<"/api/applications/[id]/events/[eventId]">;

/** Calendar: remove a date from a tracked job. */
export const DELETE = handle(async (request: NextRequest, ctx: Ctx) => {
  const user = await requireUser(request);
  const { id, eventId } = await ctx.params;
  if (!ObjectId.isValid(id)) throw new ApiError(404, "not_found", "That application wasn't found.");
  const { applications, jobPosts } = await collections();
  const row = await applications.findOneAndUpdate(
    { _id: new ObjectId(id), userId: user._id, "events.id": eventId },
    { $pull: { events: { id: eventId } }, $set: { updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!row) throw new ApiError(404, "not_found", "That date wasn't found.");
  const job = await jobPosts.findOne({ _id: row.jobPostId, userId: user._id });
  return NextResponse.json({ application: publicApplication(row, job) });
});
