import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { collections, type CheckoutDoc } from "@/lib/db";
import { env } from "@/lib/env";
import { ApiError, handle } from "@/lib/http";
import { newSecret } from "@/lib/magic-link";
import { createCheckoutSession, createCustomer, createSubscription, PaymongoError } from "@/lib/paymongo";
import { isPaid, PRICES } from "@/lib/plans";
import { CheckoutSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/session";

/**
 * Section 5.4 step 3. Returns a URL the panel opens in a new tab (BR-1).
 * - Job Hunt Pass: PayMongo's hosted checkout (GCash, Maya, QR Ph, card).
 * - Pro monthly/yearly: a PayMongo subscription; its first invoice is paid on
 *   our pay page, which sends card details straight to PayMongo (SEC-4).
 */
export const POST = handle(async (request: Request) => {
  const user = await requireUser(request);
  const { plan } = CheckoutSchema.parse(await request.json());
  const { checkouts, users } = await collections();
  const now = new Date();

  if (isPaid(user) && user.plan !== "pass") {
    throw new ApiError(409, "already_paid", "You already have Pro. Manage it in Settings.");
  }

  const doc: CheckoutDoc = {
    _id: new ObjectId(),
    userId: user._id,
    plan,
    kind: plan === "pass" ? "pass" : "subscription",
    token: newSecret(),
    checkoutSessionId: null,
    subscriptionId: null,
    paymentIntentId: null,
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };
  const doneUrl = `${env.appUrl}/billing/done?c=${encodeURIComponent(doc.token)}`;

  try {
    if (plan === "pass") {
      const { data } = await createCheckoutSession({
        name: PRICES.pass.label,
        amount: PRICES.pass.amount,
        referenceNumber: doc._id.toHexString(),
        metadata: { userId: user._id.toHexString(), plan },
        successUrl: doneUrl,
        cancelUrl: `${doneUrl}&cancelled=1`,
        email: user.email,
        customerName: user.name,
      });
      doc.checkoutSessionId = data.id;
      await checkouts.insertOne(doc);
      return NextResponse.json({ url: data.attributes.checkout_url });
    }

    // Reuse an unpaid subscription started in the last 23 hours (PayMongo cancels it at 24).
    const recent = await checkouts.findOne({
      userId: user._id,
      plan,
      kind: "subscription",
      status: "pending",
      createdAt: { $gt: new Date(now.getTime() - 23 * 3600_000) },
    });
    if (recent) return NextResponse.json({ url: `${env.appUrl}/billing/pay/${encodeURIComponent(recent.token)}` });

    let customerId = user.paymongoCustomerId ?? null;
    if (!customerId) {
      const [first, ...rest] = (user.name ?? user.email.split("@")[0]).trim().split(/\s+/);
      const { data } = await createCustomer(
        { firstName: first || "LetterFit", lastName: rest.join(" ") || "User", email: user.email },
        `cus-${user._id.toHexString()}`,
      );
      customerId = data.id;
      await users.updateOne({ _id: user._id }, { $set: { paymongoCustomerId: customerId, updatedAt: now } });
    }

    const planId = plan === "pro_monthly" ? env.paymongoPlanMonthly : env.paymongoPlanYearly;
    const { data: sub } = await createSubscription(customerId, planId, doc._id.toHexString());
    const intentId = sub.attributes.latest_invoice?.payment_intent?.id;
    if (!intentId) throw new Error(`Subscription ${sub.id} has no first-invoice payment intent`);
    doc.subscriptionId = sub.id;
    doc.paymentIntentId = intentId;
    await checkouts.insertOne(doc);
    return NextResponse.json({ url: `${env.appUrl}/billing/pay/${encodeURIComponent(doc.token)}` });
  } catch (err) {
    if (err instanceof PaymongoError) {
      console.error("PayMongo checkout failed", err.status, JSON.stringify(err.detail));
      throw new ApiError(502, "billing_unavailable", "We couldn't start the payment just now. Please try again in a minute.");
    }
    throw err;
  }
});
