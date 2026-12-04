import type { ObjectId } from "mongodb";
import { collections, type UserDoc } from "./db";
import { longDate, peso, sendEmail } from "./email";
import { env } from "./env";
import { billingDate, cancelSubscription, getSubscription, type SubscriptionAttributes } from "./paymongo";
import { GRACE_DAYS, PASS_DAYS, PRICES, type PaidPlan } from "./plans";

const DAY = 86_400_000;

export function planForPaymongoPlan(planId: string | null | undefined): "pro_monthly" | "pro_yearly" | null {
  if (!planId) return null;
  if (planId === env.paymongoPlanMonthly) return "pro_monthly";
  if (planId === env.paymongoPlanYearly) return "pro_yearly";
  return null;
}

async function setUser(userId: ObjectId, set: Partial<UserDoc>): Promise<UserDoc | null> {
  const { users } = await collections();
  return users.findOneAndUpdate({ _id: userId }, { $set: { ...set, updatedAt: new Date() } }, { returnDocument: "after" });
}

/** Free again (section 5.5): paid features end, data stays. */
export async function dropToFree(userId: ObjectId): Promise<void> {
  await setUser(userId, { plan: "free", planStatus: "expired", subscriptionId: null, graceEndsAt: null, reminderSentFor: null });
}

/** The user a subscription belongs to: the user record, else the checkout that started it. */
export async function userForSubscription(subscriptionId: string): Promise<UserDoc | null> {
  const { users, checkouts } = await collections();
  const direct = await users.findOne({ subscriptionId });
  if (direct) return direct;
  const checkout = await checkouts.findOne({ subscriptionId });
  return checkout ? users.findOne({ _id: checkout.userId }) : null;
}

/**
 * BR-2: plan changes come only from verified webhooks. Each subscription event
 * re-reads the subscription from PayMongo, so out-of-order or repeated events
 * converge on the same state. Returns what changed, for emails.
 */
export async function syncSubscription(
  subscriptionId: string,
): Promise<{ user: UserDoc; sub: SubscriptionAttributes; becamePastDue: boolean } | null> {
  const user = await userForSubscription(subscriptionId);
  if (!user) return null;
  const { data } = await getSubscription(subscriptionId);
  const sub = data.attributes;
  const plan = planForPaymongoPlan(sub.plan?.id ?? sub.plan_id);
  const { checkouts } = await collections();
  const now = new Date();

  // A newer subscription replaced this one: only its own cleanup applies.
  const isCurrent = !user.subscriptionId || user.subscriptionId === subscriptionId;
  let becamePastDue = false;

  switch (sub.status) {
    case "active": {
      if (!plan) throw new Error(`Unknown PayMongo plan on ${subscriptionId}`);
      await setUser(user._id, {
        plan,
        planStatus: user.planStatus === "canceled" && user.subscriptionId === subscriptionId ? "canceled" : "active",
        subscriptionId,
        planExpiresAt: billingDate(sub.next_billing_schedule) ?? user.planExpiresAt,
        graceEndsAt: null,
        paidSince: user.paidSince ?? now,
      });
      await checkouts.updateMany({ subscriptionId, status: "pending" }, { $set: { status: "paid", updatedAt: now } });
      break;
    }
    case "past_due": {
      if (!isCurrent || user.planStatus === "past_due") break;
      becamePastDue = true;
      await setUser(user._id, { planStatus: "past_due", graceEndsAt: new Date(now.getTime() + GRACE_DAYS * DAY) });
      break;
    }
    case "unpaid": {
      // PayMongo's retries are spent; the grace period has run its course (BR-4).
      if (!isCurrent) break;
      await cancelSubscription(subscriptionId, "other").catch(() => undefined);
      await dropToFree(user._id);
      break;
    }
    case "cancelled": {
      // BR-5: keep Pro until the end of the paid period. The daily job ends it.
      if (!isCurrent || user.plan === "free") break;
      if (user.planStatus === "past_due") await dropToFree(user._id);
      else await setUser(user._id, { planStatus: "canceled" });
      break;
    }
    default:
      // incomplete / incomplete_cancelled: no plan change.
      break;
  }

  const { users } = await collections();
  const fresh = (await users.findOne({ _id: user._id })) ?? user;
  return { user: fresh, sub, becamePastDue };
}

/** checkout_session.payment.paid for a Job Hunt Pass. Idempotent per checkout. */
export async function activatePass(checkoutId: ObjectId, amountPaid: number | null): Promise<UserDoc | null> {
  const { checkouts, users } = await collections();
  const now = new Date();
  const checkout = await checkouts.findOneAndUpdate(
    { _id: checkoutId, kind: "pass", status: "pending" },
    { $set: { status: "paid", updatedAt: now } },
  );
  if (!checkout) return null; // already applied, or not ours
  if (amountPaid !== null && amountPaid < PRICES.pass.amount) throw new Error(`Pass paid ${amountPaid}, expected ${PRICES.pass.amount}`);

  const user = await users.findOne({ _id: checkout.userId });
  if (!user) return null;
  // A second Pass bought before the first ends adds 30 days after it.
  const base = user.plan === "pass" && user.planExpiresAt && user.planExpiresAt > now ? user.planExpiresAt : now;
  return setUser(user._id, {
    plan: "pass",
    planStatus: "active",
    planExpiresAt: new Date(base.getTime() + PASS_DAYS * DAY),
    graceEndsAt: null,
    reminderSentFor: null,
    paidSince: user.paidSince ?? now,
  });
}

const PLAN_NAMES: Record<PaidPlan, string> = {
  pro_monthly: "Pro, monthly",
  pro_yearly: "Pro, yearly",
  pass: "Job Hunt Pass",
};

/** BR-7: a receipt for every payment. */
export async function sendReceipt(user: UserDoc, plan: PaidPlan, amount: number, paymentRef: string): Promise<void> {
  const until =
    user.planExpiresAt &&
    (plan === "pass" ? `Your Pass runs until ${longDate(user.planExpiresAt)}.` : `Your plan renews on ${longDate(user.planExpiresAt)}.`);
  await sendEmail(
    user.email,
    `Your LetterFit receipt: ${PLAN_NAMES[plan]}`,
    [
      `Thanks for your payment.`,
      ``,
      `Plan: LetterFit ${PLAN_NAMES[plan]}`,
      `Amount: ${peso(amount)}`,
      `Date: ${longDate(new Date())}`,
      `Reference: ${paymentRef}`,
      ``,
      until ?? "",
      `Paid by PayMongo. LetterFit never sees your card or wallet details.`,
      ``,
      `Questions about this charge? Reply to this email.`,
    ].join("\n"),
  );
}

export async function sendPastDueNotice(user: UserDoc): Promise<void> {
  const until = user.graceEndsAt ? longDate(user.graceEndsAt) : `${GRACE_DAYS} days from now`;
  await sendEmail(
    user.email,
    "Your LetterFit payment didn't go through",
    `We couldn't charge your payment method for LetterFit Pro.\n\nYou keep Pro until ${until}. To keep it after that, open LetterFit in Chrome, go to Settings and tap "Pay now".\n\nYour resumes, letters and tracker are safe either way.`,
  );
}
