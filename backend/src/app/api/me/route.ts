import { NextResponse } from "next/server";
import { z } from "zod";
import { collections } from "@/lib/db";
import { env } from "@/lib/env";
import { ApiError, handle } from "@/lib/http";
import { limitsFor } from "@/lib/plans";
import { LetterRulesSchema } from "@/lib/schemas";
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

const Patch = z.object({ letterRules: LetterRulesSchema });

/** Saves the user's own letter rules ("My letter rules"). Empty clears them. */
export const PATCH = handle(async (request: Request) => {
  const user = await requireUser(request);
  const parsed = Patch.safeParse(await request.json());
  if (!parsed.success) throw new ApiError(400, "invalid_input", parsed.error.issues[0]?.message ?? "Check your rules and try again.");
  const { users } = await collections();
  const updated = await users.findOneAndUpdate(
    { _id: user._id },
    { $set: { letterRules: parsed.data.letterRules || null, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  return NextResponse.json({ user: publicUser(updated ?? user) });
});
