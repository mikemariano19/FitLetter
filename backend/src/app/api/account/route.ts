import { collections } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { cancelSubscription, PaymongoError } from "@/lib/paymongo";
import { handle } from "@/lib/http";
import { requireUser } from "@/lib/session";

/**
 * FR-3 / SEC-7: delete the account and everything tied to it.
 * Add every new user-owned collection here. Payment records (payments) are
 * kept only as accounting requires.
 */
export const DELETE = handle(async (request: Request) => {
  const user = await requireUser(request);
  // Stop billing first: never leave a subscription charging a deleted account.
  if (user.subscriptionId && (user.planStatus === "active" || user.planStatus === "past_due")) {
    try {
      await cancelSubscription(user.subscriptionId, "other");
    } catch (err) {
      if (err instanceof PaymongoError) {
        throw new ApiError(502, "billing_unavailable", "We couldn't cancel your subscription, so your account wasn't deleted. Please try again in a minute.");
      }
      throw err;
    }
  }
  const { users, resumes, loginRequests, jobPosts, analyses, drafts, usage, applications, checkouts, lessons } = await collections();
  await Promise.all([
    resumes.deleteMany({ userId: user._id }),
    jobPosts.deleteMany({ userId: user._id }),
    analyses.deleteMany({ userId: user._id }),
    drafts.deleteMany({ userId: user._id }),
    usage.deleteMany({ userId: user._id }),
    applications.deleteMany({ userId: user._id }),
    checkouts.deleteMany({ userId: user._id }),
    lessons.deleteMany({ userId: user._id }),
    loginRequests.deleteMany({ email: user.email }),
  ]);
  await users.deleteOne({ _id: user._id });
  return new Response(null, { status: 204 });
});
