import { collections } from "@/lib/db";
import { handle } from "@/lib/http";
import { requireUser } from "@/lib/session";

/**
 * RA 10173 rights of access and data portability: everything FitLetter holds
 * about the user, as one JSON file. Internal fields (hashes, PayMongo payloads)
 * are left out; ids are kept so records can be matched up.
 */
export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  const { resumes, jobPosts, analyses, drafts, applications, usage, payments, lessons } = await collections();
  const mine = { userId: user._id };
  const omit = { userId: 0, contentHash: 0 } as const;

  const [r, j, a, d, ap, u, p, l] = await Promise.all([
    resumes.find(mine, { projection: omit }).sort({ createdAt: 1 }).toArray(),
    jobPosts.find(mine, { projection: omit }).sort({ createdAt: 1 }).toArray(),
    analyses.find(mine, { projection: omit }).sort({ createdAt: 1 }).toArray(),
    drafts.find(mine, { projection: omit }).sort({ createdAt: 1 }).toArray(),
    applications.find(mine, { projection: omit }).sort({ createdAt: 1 }).toArray(),
    usage.find(mine, { projection: { userId: 0, tokens: 0 } }).sort({ periodStart: 1 }).toArray(),
    payments
      .find(mine, { projection: { _id: 0, type: 1, amount: 1, currency: 1, status: 1, createdAt: 1 } })
      .sort({ createdAt: 1 })
      .toArray(),
    lessons.find(mine, { projection: { _id: 0, userId: 0 } }).sort({ count: -1 }).toArray(),
  ]);

  const data = {
    exportedAt: new Date().toISOString(),
    about: "Everything FitLetter holds about your account. Amounts are in centavos. See /privacy for what each part is.",
    account: {
      email: user.email,
      name: user.name,
      signIn: user.authProvider,
      plan: user.plan,
      planStatus: user.planStatus,
      planExpiresAt: user.planExpiresAt,
      letterRules: user.letterRules ?? null,
      createdAt: user.createdAt,
    },
    resumes: r,
    jobPosts: j,
    matches: a,
    coverLetters: d,
    tracker: ap,
    monthlyUsage: u,
    payments: p,
    letterLessons: l,
  };

  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="fitletter-data-${day}.json"`,
      "cache-control": "no-store",
    },
  });
});
