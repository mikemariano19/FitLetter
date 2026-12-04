import type { UserDoc } from "./db";

/** Limits from SRD section 5.1. Only the ones used so far live here. */
export function limitsFor(user: Pick<UserDoc, "plan" | "planStatus">) {
  const paid = user.plan !== "free" && (user.planStatus === "active" || user.planStatus === "past_due" || user.planStatus === "canceled");
  return {
    resumeVersions: paid ? 5 : 1,
  };
}
