import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { collections } from "@/lib/db";
import { env } from "@/lib/env";
import { ApiError, handle } from "@/lib/http";
import { newSecret } from "@/lib/magic-link";
import { getSubscription, PaymongoError } from "@/lib/paymongo";
import { requireUser } from "@/lib/session";

/** BR-4: a past-due user pays the open invoice on the same pay page. */
export const POST = handle(async (request: Request) => {
  const user = await requireUser(request);
  if (user.planStatus !== "past_due" || !user.subscriptionId) {
    throw new ApiError(409, "nothing_due", "There's nothing to pay right now.");
  }
  try {
    const { data } = await getSubscription(user.subscriptionId);
    const invoice = data.attributes.latest_invoice;
    const intentId = invoice?.status === "open" ? invoice.payment_intent?.id : null;
    if (!intentId) throw new ApiError(409, "nothing_due", "There's nothing to pay right now. Your plan updates in a moment.");
    const { checkouts } = await collections();
    const now = new Date();
    const token = newSecret();
    await checkouts.insertOne({
      _id: new ObjectId(),
      userId: user._id,
      plan: user.plan === "pro_yearly" ? "pro_yearly" : "pro_monthly",
      kind: "invoice",
      token,
      checkoutSessionId: null,
      subscriptionId: user.subscriptionId,
      paymentIntentId: intentId,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
    return NextResponse.json({ url: `${env.appUrl}/billing/pay/${encodeURIComponent(token)}` });
  } catch (err) {
    if (err instanceof PaymongoError) {
      console.error("PayMongo pay-due failed", err.status, JSON.stringify(err.detail));
      throw new ApiError(502, "billing_unavailable", "We couldn't open the payment just now. Please try again in a minute.");
    }
    throw err;
  }
});
