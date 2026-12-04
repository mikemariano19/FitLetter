import { ObjectId } from "mongodb";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { collections } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { publicAnalysis } from "@/lib/serialize";
import { requireUser } from "@/lib/session";

const Body = z.object({ applied: z.boolean() });

/** FR-15: the user marks a suggestion as applied to their resume (or not). */
export const PATCH = handle(async (request: NextRequest, ctx: RouteContext<"/api/analyses/[id]/tweaks/[tweakId]">) => {
  const user = await requireUser(request);
  const { id, tweakId } = await ctx.params;
  if (!ObjectId.isValid(id)) throw new ApiError(404, "not_found", "Suggestion not found.");
  const { applied } = Body.parse(await request.json());
  const { analyses } = await collections();
  const updated = await analyses.findOneAndUpdate(
    { _id: new ObjectId(id), userId: user._id, "tweaks.id": tweakId },
    { $set: { "tweaks.$.applied": applied, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!updated) throw new ApiError(404, "not_found", "Suggestion not found.");
  return NextResponse.json({ analysis: publicAnalysis(updated) });
});
