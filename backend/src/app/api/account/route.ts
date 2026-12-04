import { collections } from "@/lib/db";
import { handle } from "@/lib/http";
import { requireUser } from "@/lib/session";

/**
 * FR-3 / SEC-7: delete the account and everything tied to it.
 * Add every new user-owned collection here. Payment records (milestone 4)
 * are kept only as accounting requires.
 */
export const DELETE = handle(async (request: Request) => {
  const user = await requireUser(request);
  const { users, resumes, loginRequests, jobPosts, analyses, drafts, usage, applications } = await collections();
  await Promise.all([
    resumes.deleteMany({ userId: user._id }),
    jobPosts.deleteMany({ userId: user._id }),
    analyses.deleteMany({ userId: user._id }),
    drafts.deleteMany({ userId: user._id }),
    usage.deleteMany({ userId: user._id }),
    applications.deleteMany({ userId: user._id }),
    loginRequests.deleteMany({ email: user.email }),
  ]);
  await users.deleteOne({ _id: user._id });
  return new Response(null, { status: 204 });
});
