import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { activatePass, sendPastDueNotice, sendReceipt, syncSubscription } from "@/lib/billing";
import { collections, type PaymentDoc } from "@/lib/db";
import { env } from "@/lib/env";
import { verifyWebhookSignature, type WebhookEvent } from "@/lib/paymongo";
import { PRICES } from "@/lib/plans";

/**
 * PayMongo webhooks (BR-2, BR-9, SEC-5).
 * 1. Verify the signature on the raw body before parsing.
 * 2. Store the event once by id; a repeat of a processed event is acknowledged and skipped.
 * 3. Apply it. On failure answer 500 so PayMongo retries (up to 12 times).
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyWebhookSignature(raw, request.headers.get("paymongo-signature"))) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let event: WebhookEvent;
  try {
    event = JSON.parse(raw) as WebhookEvent;
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const eventId = event?.data?.id;
  const type = event?.data?.attributes?.type;
  const resource = event?.data?.attributes?.data;
  if (!eventId || !type || !resource) return NextResponse.json({ error: "unexpected payload" }, { status: 400 });

  const { payments } = await collections();
  const now = new Date();
  const attrs = resource.attributes ?? {};
  const doc: PaymentDoc = {
    _id: new ObjectId(),
    provider: "paymongo",
    eventId,
    type,
    livemode: !!event.data.attributes.livemode,
    userId: null,
    amount: typeof attrs.amount === "number" ? attrs.amount : null,
    currency: typeof attrs.currency === "string" ? attrs.currency : null,
    status: typeof attrs.status === "string" ? attrs.status : null,
    raw: event,
    processedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  try {
    await payments.insertOne(doc);
  } catch (err) {
    if ((err as { code?: number }).code !== 11000) throw err;
    const seen = await payments.findOne({ eventId });
    if (seen?.processedAt) return NextResponse.json({ ok: true, duplicate: true });
    // Stored before but not applied (an earlier attempt failed): apply now.
  }

  // Test-mode events never touch live plans, and the reverse.
  if (doc.livemode !== env.paymongoLivemode) {
    await payments.updateOne({ eventId }, { $set: { processedAt: now, status: "ignored_mode", updatedAt: now } });
    return NextResponse.json({ ok: true, ignored: "mode" });
  }

  try {
    const userId = await apply(type, resource);
    await payments.updateOne({ eventId }, { $set: { processedAt: new Date(), userId, updatedAt: new Date() } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(`PayMongo event ${eventId} (${type}) failed`, err);
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}

type Resource = WebhookEvent["data"]["attributes"]["data"];

async function apply(type: string, resource: Resource): Promise<ObjectId | null> {
  const a = resource.attributes ?? {};

  if (type === "checkout_session.payment.paid") {
    const ref = typeof a.reference_number === "string" ? a.reference_number : null;
    if (!ref || !ObjectId.isValid(ref)) return null;
    const payments = Array.isArray(a.payments) ? (a.payments as { id: string; attributes?: { status?: string; amount?: number } }[]) : [];
    const paid = payments.find((p) => p.attributes?.status === "paid");
    const user = await activatePass(new ObjectId(ref), paid?.attributes?.amount ?? null);
    if (user) await sendReceipt(user, "pass", paid?.attributes?.amount ?? PRICES.pass.amount, paid?.id ?? resource.id);
    return user?._id ?? null;
  }

  if (type.startsWith("subscription.invoice.")) {
    const subscriptionId = typeof a.resource_id === "string" ? a.resource_id : null;
    if (!subscriptionId) return null;
    const res = await syncSubscription(subscriptionId);
    if (!res) return null;
    if (type === "subscription.invoice.paid") {
      const plan = res.user.plan === "pro_yearly" ? "pro_yearly" : "pro_monthly";
      await sendReceipt(res.user, plan, typeof a.amount === "number" ? a.amount : PRICES[plan].amount, resource.id);
    }
    if (res.becamePastDue) await sendPastDueNotice(res.user);
    return res.user._id;
  }

  if (type.startsWith("subscription.")) {
    const res = await syncSubscription(resource.id);
    if (res?.becamePastDue) await sendPastDueNotice(res.user);
    return res?.user._id ?? null;
  }

  // Other events are stored for the record only.
  return null;
}
