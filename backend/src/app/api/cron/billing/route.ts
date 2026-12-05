import { NextResponse } from "next/server";
import { dropToFree } from "@/lib/billing";
import { collections } from "@/lib/db";
import { longDate, sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { launchMetrics } from "@/lib/metrics";
import { cancelSubscription } from "@/lib/paymongo";

const DAY = 86_400_000;

/**
 * Daily billing job (vercel.json). Vercel Cron sends "Authorization: Bearer $CRON_SECRET".
 * - BR-6: remind 3 days before a Pass ends. BR-7: remind 3 days before a yearly renewal.
 * - NFR-4: email the operator when average AI cost per paid user goes over 25% of their monthly price.
 * - Section 5.5: end Passes and canceled plans at their end date; end past-due plans after the grace period (BR-4).
 */
export async function GET(request: Request) {
  if (request.headers.get("authorization") !== `Bearer ${env.cronSecret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { users } = await collections();
  const now = new Date();
  const soon = new Date(now.getTime() + 3 * DAY);
  const report = { passReminders: 0, renewalReminders: 0, ended: 0, graceEnded: 0, errors: 0 };

  const remind = users.find({
    planStatus: "active",
    plan: { $in: ["pass", "pro_yearly"] },
    planExpiresAt: { $gt: now, $lte: soon },
  });
  for await (const u of remind) {
    if (u.reminderSentFor && u.planExpiresAt && u.reminderSentFor.getTime() === u.planExpiresAt.getTime()) continue;
    try {
      if (u.plan === "pass") {
        await sendEmail(
          u.email,
          "Your Job Hunt Pass ends soon",
          `Your FitLetter Job Hunt Pass ends on ${longDate(u.planExpiresAt!)}.\n\nStill hunting? Open FitLetter in Chrome and tap Free, then pick a new Pass or Pro. After it ends you're back on Free, and your resumes, letters and tracker stay.`,
        );
        report.passReminders++;
      } else {
        await sendEmail(
          u.email,
          "Your FitLetter Pro renews soon",
          `Your yearly FitLetter Pro plan renews on ${longDate(u.planExpiresAt!)} for ₱1,590.\n\nNothing to do if you want to keep it. To stop it renewing, open FitLetter in Chrome and go to Settings.`,
        );
        report.renewalReminders++;
      }
      await users.updateOne({ _id: u._id }, { $set: { reminderSentFor: u.planExpiresAt, updatedAt: new Date() } });
    } catch (err) {
      console.error("Reminder failed", u._id.toHexString(), err);
      report.errors++;
    }
  }

  const ended = await users
    .find({
      plan: { $ne: "free" },
      planExpiresAt: { $lte: now },
      $or: [{ plan: "pass" }, { planStatus: "canceled" }],
    })
    .toArray();
  for (const u of ended) {
    await dropToFree(u._id);
    report.ended++;
  }

  const lapsed = await users.find({ planStatus: "past_due", graceEndsAt: { $lte: now } }).toArray();
  for (const u of lapsed) {
    if (u.subscriptionId) await cancelSubscription(u.subscriptionId, "other").catch(() => report.errors++);
    await dropToFree(u._id);
    report.graceEnded++;
  }

  let costAlert: "sent" | "ok" | "skipped" = "skipped";
  try {
    const m = await launchMetrics(now);
    const share = m.targets.aiCostShareOfPrice.value;
    if (share !== null && env.adminEmail) {
      costAlert = "ok";
      if (share > 0.25) {
        await sendEmail(
          env.adminEmail,
          `FitLetter AI cost is ${Math.round(share * 100)}% of the Pro price`,
          [
            `Average AI cost per paid user this month is ${Math.round(share * 100)}% of their monthly price (target: under 25%, NFR-4).`,
            ``,
            `Paid users: ${m.users.paid}. Total AI cost this month: US$${m.aiCost.totalUsd}.`,
            `Highest-cost paid users (ids): ${m.aiCost.topPaidUsers.map((u) => `${u.userId} US$${u.costUsd}`).join(", ") || "none"}`,
            ``,
            `Details: GET /api/admin/metrics with the cron secret.`,
          ].join("\n"),
        );
        costAlert = "sent";
      }
    }
  } catch (err) {
    console.error("Cost check failed", err);
    report.errors++;
  }

  return NextResponse.json({ ...report, costAlert });
}
