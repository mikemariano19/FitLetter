import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { loadForEdit, saveEdit } from "@/lib/draft-edit";
import { ApiError, handle } from "@/lib/http";
import { fixLetter } from "@/lib/job-ai";
import { learnFromEdit } from "@/lib/lessons";
import { LetterTextSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/session";

const Body = z.object({
  noteId: z.string().max(10),
  /** The letter as the user has it now, with their own edits. */
  text: LetterTextSchema,
});

/** Applies one review note to the letter and saves the result. The other notes stay. */
export const POST = handle(async (request: NextRequest, ctx: RouteContext<"/api/drafts/[id]/fix">) => {
  const user = await requireUser(request);
  const { id } = await ctx.params;
  const { noteId, text } = Body.parse(await request.json());
  const { draft, base, category } = await loadForEdit(request, user, id);

  const note = draft.review?.find((n) => n.id === noteId);
  if (!note) throw new ApiError(404, "not_found", "This note is gone. Check the letter again.");
  if (note.fixed) throw new ApiError(409, "already_fixed", "This one is already fixed.");

  const fixed = await fixLetter({ ...base, letter: text, note });
  await learnFromEdit(user._id, category, [note], "fixed");
  // A fix often settles other notes too: any note whose quoted words are gone counts as fixed.
  const review = draft.review!.map((n) =>
    n.id === noteId || (n.quote && text.includes(n.quote) && !fixed.includes(n.quote)) ? { ...n, fixed: true } : n,
  );
  return NextResponse.json(await saveEdit(user, draft, fixed, review));
});
