import type { UserDoc } from "./db";
import type { Tone } from "./schemas";

/** Limits from SRD section 5.1. */
export function isPaid(user: Pick<UserDoc, "plan" | "planStatus">): boolean {
  return user.plan !== "free" && (user.planStatus === "active" || user.planStatus === "past_due" || user.planStatus === "canceled");
}

export function limitsFor(user: Pick<UserDoc, "plan" | "planStatus">) {
  const paid = isPaid(user);
  return {
    resumeVersions: paid ? 5 : 1,
    /** null = unlimited, subject to the fair-use cap on aiActions. */
    matchChecks: paid ? null : 10,
    drafts: paid ? null : 5,
    aiActions: paid ? 300 : null,
    /** null = unlimited tracker rows. */
    trackerEntries: paid ? null : 25,
    tones: (paid ? ["professional", "friendly", "concise"] : ["professional"]) as Tone[],
  };
}
export type Limits = ReturnType<typeof limitsFor>;
