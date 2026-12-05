import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { handle } from "@/lib/http";
import { limitsFor } from "@/lib/plans";
import { publicUser, requireUser } from "@/lib/session";
import { usageSummary } from "@/lib/usage";

export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  return NextResponse.json({
    user: publicUser(user),
    limits: limitsFor(user),
    usage: await usageSummary(user),
    // Where "Send feedback" and refund requests go (beta, BR-8).
    contactEmail: env.contactEmail,
  });
});
