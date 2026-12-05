import { ObjectId } from "mongodb";
import { NextResponse, type NextRequest } from "next/server";
import { collections, type ApplicationEvent } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { ApplicationEventSchema } from "@/lib/schemas";
import { publicApplication } from "@/lib/serialize";
import { requireUser } from "@/lib/session";
import { MAX_EVENTS } from "@/lib/tracker";

type Ctx = RouteContext<"/api/applications/[id]/events">;

/** Calendar: add an interview or other date to a tracked job. */
export const POST = handle(async (request: NextRequest, ctx: Ctx) => {
  const user = await requireUser(request);
  const { id } = await ctx.params;
  if (!ObjectId.isValid(id)) throw new ApiError(404, "not_found", "That application wasn't found.");
  const input = ApplicationEventSchema.parse(await request.json());
  const now = new Date();
  const event: ApplicationEvent = { id: new ObjectId().toHexString(), kind: input.kind, at: new Date(input.at), allDay: input.allDay, note: input.note, createdAt: now };

  const { applications, jobPosts } = await collections();
  // The size check rides in the filter, so two adds at once can't pass the cap.
  const row = await applications.findOneAndUpdate(
    { _id: new ObjectId(id), userId: user._id, [`events.${MAX_EVENTS - 1}`]: { $exists: false } },
    { $push: { events: event }, $set: { updatedAt: now } },
    { returnDocument: "after" },
  );
  if (!row) {
    const exists = await applications.countDocuments({ _id: new ObjectId(id), userId: user._id });
    if (!exists) throw new ApiError(404, "not_found", "That application wasn't found.");
    throw new ApiError(400, "too_many_events", `A job can have up to ${MAX_EVENTS} dates. Remove one you no longer need.`);
  }
  const job = await jobPosts.findOne({ _id: row.jobPostId, userId: user._id });
  return NextResponse.json({ application: publicApplication(row, job) }, { status: 201 });
});
