import { NextResponse } from "next/server";
import { dropToFree } from "@/lib/billing";
import { collections } from "@/lib/db";
import { longDate, sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { cancelSubscription } from "@/lib/paymongo";

const DAY = 86_400_000;

/**
 * Daily billing job (vercel.json). Vercel Cron sends "Authorization: Bearer $CRON_SECRET".
 * - BR-6: remind 3 days before a Pass ends. BR-7: remind 3 days before a yearly renewal.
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
          `Your LetterFit Job Hunt Pass ends on ${longDate(u.planExpiresAt!)}.\n\nStill hunting? Open LetterFit in Chrome and tap Free, then pick a new Pass or Pro. After it ends you're back on Free, and your resumes, letters and tracker stay.`,
        );
        report.passReminders++;
      } else {
        await sendEmail(
          u.email,
          "Your LetterFit Pro renews soon",
          `Your yearly LetterFit Pro plan renews on ${longDate(u.planExpiresAt!)} for ₱1,590.\n\nNothing to do if you want to keep it. To stop it renewing, open LetterFit in Chrome and go to Settings.`,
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

  return NextResponse.json(report);
}
