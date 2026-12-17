import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { loadForEdit, saveEdit } from "@/lib/draft-edit";
import { handle } from "@/lib/http";
import { HUMANIZE_MODES, humanizeLetter } from "@/lib/job-ai";
import { LetterTextSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/session";

const Body = z.object({
  mode: z.enum(HUMANIZE_MODES),
  /** The letter as the user has it now, with their own edits. */
  text: LetterTextSchema,
});

/** Humanize: rewrites the whole letter in one style and saves it. The old review no longer fits, so it is cleared. */
export const POST = handle(async (request: NextRequest, ctx: RouteContext<"/api/drafts/[id]/humanize">) => {
  const user = await requireUser(request);
  const { id } = await ctx.params;
  const { mode, text } = Body.parse(await request.json());
  const { draft, base } = await loadForEdit(request, user, id);
  const letter = await humanizeLetter({ ...base, letter: text, mode });
  return NextResponse.json(await saveEdit(user, draft, letter, null));
});
