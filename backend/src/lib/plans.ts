import type { Plan, UserDoc } from "./db";
import type { Tone } from "./schemas";

export type PaidPlan = Exclude<Plan, "free">;

/** SRD 5.1 prices, in centavos (PayMongo amounts are integers in centavos). */
export const PRICES: Record<PaidPlan, { amount: number; label: string }> = {
  pro_monthly: { amount: 19_900, label: "FitLetter Pro, monthly" },
  pro_yearly: { amount: 159_000, label: "FitLetter Pro, yearly" },
  pass: { amount: 24_900, label: "FitLetter Job Hunt Pass, 30 days" },
};

export const PASS_DAYS = 30;
/** BR-4: a failed renewal keeps Pro this long. */
export const GRACE_DAYS = 3;

type PlanFields = Pick<UserDoc, "plan" | "planStatus" | "planExpiresAt"> & Partial<Pick<UserDoc, "graceEndsAt">>;

/**
 * Whether the user has paid features right now (section 5.5). Dates are checked
 * here too, so an ended Pass or lapsed grace period stops counting at once,
 * even before the daily billing job tidies the user record.
 */
export function isPaid(user: PlanFields, now = new Date()): boolean {
  if (user.plan === "free" || user.planStatus === "expired") return false;
  if (user.planStatus === "past_due") return !user.graceEndsAt || user.graceEndsAt > now;
  // An active subscription stays paid until a webhook says otherwise; renewals can land a little after the date.
  if (user.plan !== "pass" && user.planStatus === "active") return true;
  // A Pass, or a canceled subscription: paid until the end of what was paid for.
  return !!user.planExpiresAt && user.planExpiresAt > now;
}

export function limitsFor(user: PlanFields) {
  const paid = isPaid(user);
  return {
    resumeVersions: paid ? 5 : 1,
    /** Letter versions kept per job; writing past it replaces the oldest. */
    letterVersions: paid ? 5 : 2,
    /** Projects with a link FitLetter can read, per resume. */
    projectLinks: paid ? 5 : 2,
    /** null = unlimited, subject to the fair-use cap on aiActions. */
    matchChecks: paid ? null : 10,
    drafts: paid ? null : 5,
    aiActions: paid ? 300 : null,
    tones: (paid ? ["professional", "friendly", "concise"] : ["professional"]) as Tone[],
    /** null = unlimited tracker rows. */
    trackerEntries: paid ? null : 25,
  };
}
export type Limits = ReturnType<typeof limitsFor>;
