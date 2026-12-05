import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { collections } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { SimilarSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/session";
import { findSimilar } from "@/lib/tracker";

/**
 * Before the user checks or applies to a job: has a similar one already gone
 * out from their tracker? Takes a saved job post, or the job read from the page
 * before anything is saved, so the warning comes before a free check is used.
 */
export const POST = handle(async (request: Request) => {
  const user = await requireUser(request);
  await rateLimit([{ key: `similar:user:${user._id.toHexString()}`, limit: 60, windowSec: 60 }]);
  const input = SimilarSchema.parse(await request.json());

  if ("jobPostId" in input) {
    const { jobPosts } = await collections();
    const job = await jobPosts.findOne({ _id: new ObjectId(input.jobPostId), userId: user._id });
    if (!job) throw new ApiError(404, "not_found", "That job wasn't found.");
    return NextResponse.json({ similar: await findSimilar(user._id, { id: job._id, contentHash: job.contentHash, title: job.title, company: job.company, description: job.description }) });
  }
  return NextResponse.json({ similar: await findSimilar(user._id, input) });
});
