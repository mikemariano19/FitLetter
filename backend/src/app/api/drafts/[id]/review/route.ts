import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { loadForEdit, saveEdit } from "@/lib/draft-edit";
import { handle } from "@/lib/http";
import { reviewLetter } from "@/lib/job-ai";
import { learnFromEdit } from "@/lib/lessons";
import { LetterTextSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/session";

const Body = z.object({ text: LetterTextSchema });

/** "Check again": saves the letter as the user has it now and reviews it afresh. */
export const POST = handle(async (request: NextRequest, ctx: RouteContext<"/api/drafts/[id]/review">) => {
  const user = await requireUser(request);
  const { id } = await ctx.params;
  const { text } = Body.parse(await request.json());
  const { draft, base, category } = await loadForEdit(request, user, id);
  // The user's own words are saved exactly as typed.
  const review = await reviewLetter({ ...base, letter: text });
  await learnFromEdit(user._id, category, review, "recheck");
  return NextResponse.json(await saveEdit(user, draft, text, review));
});
