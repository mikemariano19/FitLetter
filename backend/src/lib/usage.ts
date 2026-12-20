import { ObjectId } from "mongodb";
import { collections, type UserDoc } from "./db";
import { ApiError } from "./http";
import { limitsFor } from "./plans";

/**
 * Start of the current usage period. Free counters reset on the 1st of each
 * month, Asia/Manila time (SRD §5.1). Paid plans use the same monthly window
 * until billing (milestone 4) supplies real billing periods.
 */
export function currentPeriodStart(now = new Date()): Date {
  const manila = new Date(now.getTime() + 8 * 3600_000); // UTC+8, no DST
  return new Date(Date.UTC(manila.getUTCFullYear(), manila.getUTCMonth(), 1) - 8 * 3600_000);
}

export type Counter = "matchChecks" | "drafts";

export async function getUsage(userId: ObjectId) {
  const { usage } = await collections();
  const periodStart = currentPeriodStart();
  const doc = await usage.findOne({ userId, periodStart });
  return { periodStart, matchChecks: doc?.matchChecks ?? 0, drafts: doc?.drafts ?? 0, aiActions: doc?.aiActions ?? 0 };
}

/** BR-3: the server decides. Throws a friendly 403 the panel turns into an upgrade prompt (FR-20). */
export async function assertCanUse(user: UserDoc, counter: Counter): Promise<void> {
  const limits = limitsFor(user);
  const used = await getUsage(user._id);
  const cap = limits[counter];
  if (cap !== null && used[counter] >= cap) {
    throw new ApiError(
      403,
      "limit_reached",
      counter === "drafts"
        ? `You've used all ${cap} free cover letters this month. They reset on the 1st, or upgrade to Pro for unlimited letters.`
        : `You've used all ${cap} free job checks this month. They reset on the 1st, or upgrade to Pro for unlimited checks.`,
    );
  }
  if (limits.aiActions !== null && used.aiActions >= limits.aiActions) {
    throw new ApiError(
      429,
      "fair_use",
      "You've reached this month's fair-use limit. It resets on the 1st. If you need more, contact us and we'll help.",
    );
  }
}

/** For AI actions with no monthly counter (letter fixes): only the paid fair-use cap applies. */
export async function assertFairUse(user: UserDoc): Promise<void> {
  const cap = limitsFor(user).aiActions;
  if (cap !== null && (await getUsage(user._id)).aiActions >= cap) {
    throw new ApiError(429, "fair_use", "You've reached this month's fair-use limit. It resets on the 1st. If you need more, contact us and we'll help.");
  }
}

/** NFR-3: count only after the AI call succeeded, so a failed call never costs a credit. */
export async function recordUse(userId: ObjectId, counter: Counter | null, aiActions = 1): Promise<void> {
  const { usage } = await collections();
  const now = new Date();
  await usage.updateOne(
    { userId, periodStart: currentPeriodStart(now) },
    {
      $inc: { aiActions, ...(counter && { [counter]: 1 }) },
      $set: { updatedAt: now },
      $setOnInsert: { _id: new ObjectId(), createdAt: now },
    },
    { upsert: true },
  );
}

/** recordUse for background extras: a failure to count never fails the request. */
export async function recordUseQuietly(userId: ObjectId): Promise<void> {
  await recordUse(userId, null).catch(() => undefined);
}

/** A letter copied from the panel. Counts toward no limit; it's for the launch metrics. */
export async function recordCopy(userId: ObjectId): Promise<void> {
  const { usage } = await collections();
  const now = new Date();
  await usage.updateOne(
    { userId, periodStart: currentPeriodStart(now) },
    { $inc: { copies: 1 }, $set: { updatedAt: now }, $setOnInsert: { _id: new ObjectId(), matchChecks: 0, drafts: 0, aiActions: 0, createdAt: now } },
    { upsert: true },
  );
}

export async function usageSummary(user: UserDoc) {
  const limits = limitsFor(user);
  const used = await getUsage(user._id);
  const left = (cap: number | null, n: number) => (cap === null ? null : Math.max(0, cap - n));
  return {
    matchChecksLeft: left(limits.matchChecks, used.matchChecks),
    draftsLeft: left(limits.drafts, used.drafts),
    resetsAt: currentPeriodStart(new Date(used.periodStart.getTime() + 32 * 86400_000)).toISOString(),
  };
}
