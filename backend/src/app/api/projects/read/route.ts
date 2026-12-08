import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, handle } from "@/lib/http";
import { limitsFor } from "@/lib/plans";
import { readProject } from "@/lib/project-ai";
import { aiRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";
import { getUsage, recordUse } from "@/lib/usage";

const Body = z
  .object({
    url: z.string().trim().max(500).nullish(),
    /** Text about the work, for sites that block us or work that isn't online. */
    text: z.string().max(20_000).nullish(),
  })
  .refine((b) => b.url?.trim() || b.text?.trim(), { message: "Add a link or paste some text about the work." });

/**
 * Reads a project from its link, or from text the user pasted, and returns the
 * project's name, description, tools and what it does. Nothing is saved: the
 * user checks the fields and saves the resume. Uses no letter or check credit;
 * the per-resume limit on linked projects is applied when the resume is saved.
 */
export const POST = handle(async (request: Request) => {
  const user = await requireUser(request);
  await aiRateLimit(request, user);
  const body = Body.parse(await request.json());

  const { aiActions } = limitsFor(user);
  if (aiActions !== null && (await getUsage(user._id)).aiActions >= aiActions) {
    throw new ApiError(429, "fair_use", "You've reached this month's fair-use limit. It resets on the 1st.");
  }

  const project = await readProject(body);
  await recordUse(user._id, null, 1);
  return NextResponse.json({ project });
});
