import { NextResponse } from "next/server";
import { dropToFree } from "@/lib/billing";
import { collections } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { cancelSubscription, PaymongoError } from "@/lib/paymongo";
import { limitsFor } from "@/lib/plans";
import { CancelSchema } from "@/lib/schemas";
import { publicUser, requireUser } from "@/lib/session";

/**
 * BR-5: stop renewing. PayMongo cancels at once, so FitLetter keeps Pro until
 * planExpiresAt (the next billing date) and the daily job ends it then.
 * Cancelling while past due ends Pro now: that period was never paid.
 */
export const POST = handle(async (request: Request) => {
  const user = await requireUser(request);
  const { reason } = CancelSchema.parse(await request.json().catch(() => ({})));
  if (!user.subscriptionId || (user.planStatus !== "active" && user.planStatus !== "past_due")) {
    throw new ApiError(409, "nothing_to_cancel", "You don't have a plan that renews.");
  }
  try {
    await cancelSubscription(user.subscriptionId, reason);
  } catch (err) {
    if (err instanceof PaymongoError) {
      console.error("PayMongo cancel failed", err.status, JSON.stringify(err.detail));
      throw new ApiError(502, "billing_unavailable", "We couldn't cancel just now. Please try again in a minute.");
    }
    throw err;
  }
  const { users } = await collections();
  if (user.planStatus === "past_due") await dropToFree(user._id);
  else await users.updateOne({ _id: user._id }, { $set: { planStatus: "canceled", updatedAt: new Date() } });
  const fresh = (await users.findOne({ _id: user._id }))!;
  return NextResponse.json({ user: publicUser(fresh), limits: limitsFor(fresh) });
});
