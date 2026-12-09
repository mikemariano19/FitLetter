import { costUsd } from "./ai-cost";
import { reviewProblemStats } from "./lessons";
import { collections } from "./db";
import { env } from "./env";
import { isPaid, PASS_DAYS, PRICES } from "./plans";
import { currentPeriodStart } from "./usage";

const DAY = 86_400_000;

/** A paid plan's price per month, in pesos, for the NFR-4 cost ratio. */
function monthlyPricePhp(plan: string): number | null {
  if (plan === "pro_monthly") return PRICES.pro_monthly.amount / 100;
  if (plan === "pro_yearly") return PRICES.pro_yearly.amount / 100 / 12;
  if (plan === "pass") return (PRICES.pass.amount / 100) * (30 / PASS_DAYS);
  return null;
}

/**
 * SRD 11.2 success metrics and NFR-4 AI cost, for the current month (Manila time).
 * Store rating is read from the Chrome Web Store dashboard.
 */
export async function launchMetrics(now = new Date()) {
  const { users, usage } = await collections();
  const periodStart = currentPeriodStart(now);

  const [weeklyActive, monthlyActive, totalUsers, paidUsers, rows] = await Promise.all([
    users.countDocuments({ lastSeenAt: { $gte: new Date(now.getTime() - 7 * DAY) } }),
    users.countDocuments({ lastSeenAt: { $gte: new Date(now.getTime() - 30 * DAY) } }),
    users.estimatedDocumentCount(),
    users.find({ plan: { $ne: "free" } }, { projection: { plan: 1, planStatus: 1, planExpiresAt: 1, graceEndsAt: 1 } }).toArray(),
    usage.find({ periodStart }).toArray(),
  ]);

  const paid = paidUsers.filter((u) => isPaid(u, now));
  const plans = new Map(paid.map((u) => [u._id.toHexString(), u.plan]));

  let drafts = 0;
  let copies = 0;
  let totalCostUsd = 0;
  const paidCosts: { userId: string; plan: string; costUsd: number; shareOfPrice: number | null }[] = [];
  for (const r of rows) {
    drafts += r.drafts ?? 0;
    copies += r.copies ?? 0;
    const cost = costUsd(r.tokens);
    totalCostUsd += cost;
    const plan = plans.get(r.userId.toHexString());
    if (plan) {
      const price = monthlyPricePhp(plan);
      const share = price && env.usdPhpRate ? (cost * env.usdPhpRate) / price : null;
      paidCosts.push({ userId: r.userId.toHexString(), plan, costUsd: round(cost, 4), shareOfPrice: share === null ? null : round(share, 3) });
    }
  }
  // Paid users with no AI use this month cost nothing; they count toward the average.
  const avgPaidCostUsd = paid.length ? paidCosts.reduce((s, c) => s + c.costUsd, 0) / paid.length : 0;
  const avgPaidPricePhp = paid.length ? paid.reduce((s, u) => s + (monthlyPricePhp(u.plan) ?? 0), 0) / paid.length : 0;
  const avgShareOfPrice = env.usdPhpRate && avgPaidPricePhp ? (avgPaidCostUsd * env.usdPhpRate) / avgPaidPricePhp : null;

  return {
    asOf: now.toISOString(),
    /** Review problems by kind and stage, last 14 days: where the letter prompts need work. */
    reviewProblems: await reviewProblemStats(),
    periodStart: periodStart.toISOString(),
    users: { total: totalUsers, weeklyActive, monthlyActive, paid: paid.length },
    targets: {
      weeklyActive: { value: weeklyActive, target: 300 },
      conversion: { value: monthlyActive ? round(paid.length / monthlyActive, 4) : null, target: "0.03 to 0.05 of active users" },
      copiedPerDraft: { value: drafts ? round(copies / drafts, 3) : null, copies, drafts, target: "over 0.6" },
      aiCostShareOfPrice: { value: avgShareOfPrice === null ? null : round(avgShareOfPrice, 3), target: "under 0.25", needs: env.usdPhpRate ? null : "USD_PHP_RATE" },
    },
    aiCost: {
      totalUsd: round(totalCostUsd, 2),
      avgPerPaidUserUsd: round(avgPaidCostUsd, 4),
      topPaidUsers: paidCosts.sort((a, b) => b.costUsd - a.costUsd).slice(0, 5),
    },
  };
}

const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;
