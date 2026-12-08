import { ObjectId } from "mongodb";
import { NextResponse, type NextRequest } from "next/server";
import { collections } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { limitsFor } from "@/lib/plans";
import { publicResume } from "@/lib/resumes";
import { ResumePatchSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/session";

type Ctx = RouteContext<"/api/resumes/[id]">;

async function resumeId(ctx: Ctx): Promise<ObjectId> {
  const { id } = await ctx.params;
  if (!ObjectId.isValid(id)) throw new ApiError(404, "not_found", "Resume not found.");
  return new ObjectId(id);
}

export const GET = handle(async (request: NextRequest, ctx: Ctx) => {
  const user = await requireUser(request);
  const { resumes } = await collections();
  const resume = await resumes.findOne({ _id: await resumeId(ctx), userId: user._id });
  if (!resume) throw new ApiError(404, "not_found", "Resume not found.");
  return NextResponse.json({ resume: publicResume(resume) });
});

/** FR-5: save the user's corrections, mark reviewed, rename, or make default. */
export const PATCH = handle(async (request: NextRequest, ctx: Ctx) => {
  const user = await requireUser(request);
  const _id = await resumeId(ctx);
  const patch = ResumePatchSchema.parse(await request.json());
  const { resumes } = await collections();
  const now = new Date();

  if (patch.parsed) {
    // Linked projects are capped per plan. A resume already over the cap (a lapsed
    // Pro plan, or links read from the PDF) can still be saved as long as it doesn't add more.
    const cap = limitsFor(user).projectLinks;
    const linked = (p: { projects: { url?: string | null }[] }) => p.projects.filter((x) => x.url?.trim()).length;
    const next = linked(patch.parsed);
    if (next > cap) {
      const current = await resumes.findOne({ _id, userId: user._id }, { projection: { parsed: 1 } });
      if (!current || next > linked(current.parsed)) {
        throw new ApiError(
          403,
          "project_limit",
          cap >= 5 ? `You can link up to ${cap} projects.` : `Free includes ${cap} linked projects. Remove a link, or go Pro to link up to 5.`,
        );
      }
    }
  }

  if (patch.isDefault) {
    await resumes.updateMany({ userId: user._id, _id: { $ne: _id } }, { $set: { isDefault: false } });
  }
  const updated = await resumes.findOneAndUpdate(
    { _id, userId: user._id },
    {
      $set: {
        updatedAt: now,
        ...(patch.label && { label: patch.label }),
        ...(patch.parsed && { parsed: patch.parsed }),
        ...(patch.reviewed && { reviewedAt: now }),
        ...(patch.isDefault && { isDefault: true }),
      },
    },
    { returnDocument: "after" },
  );
  if (!updated) throw new ApiError(404, "not_found", "Resume not found.");
  return NextResponse.json({ resume: publicResume(updated) });
});

export const DELETE = handle(async (request: NextRequest, ctx: Ctx) => {
  const user = await requireUser(request);
  const _id = await resumeId(ctx);
  const { resumes } = await collections();
  const deleted = await resumes.findOneAndDelete({ _id, userId: user._id });
  if (!deleted) throw new ApiError(404, "not_found", "Resume not found.");
  // Matches and letters made from this version go with it. Tracker rows keep their own copy of the letter.
  const { analyses, drafts } = await collections();
  const gone = await analyses.find({ userId: user._id, resumeId: _id }, { projection: { _id: 1 } }).toArray();
  await drafts.deleteMany({ userId: user._id, analysisId: { $in: gone.map((a) => a._id) } });
  await analyses.deleteMany({ userId: user._id, resumeId: _id });
  if (deleted.isDefault) {
    const next = await resumes.find({ userId: user._id }).sort({ createdAt: -1 }).limit(1).next();
    if (next) await resumes.updateOne({ _id: next._id }, { $set: { isDefault: true } });
  }
  return new Response(null, { status: 204 });
});
