import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { collections, type ResumeDoc } from "@/lib/db";
import { parseResumePdf } from "@/lib/claude";
import { ApiError, handle } from "@/lib/http";
import { limitsFor } from "@/lib/plans";
import { deleteResume, publicResume } from "@/lib/resumes";
import { aiRateLimit, rateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";

const MAX_BYTES = 5 * 1024 * 1024; // FR-4

export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  const { resumes } = await collections();
  const list = await resumes.find({ userId: user._id }).sort({ createdAt: -1 }).toArray();
  return NextResponse.json({ resumes: list.map(publicResume), limits: limitsFor(user) });
});

/**
 * FR-4: upload a PDF (multipart field "file", optional "label"), parse it, store the parsed data.
 * With "replaces" (a resume id) the new one takes that resume's place, and only once
 * the PDF has been read: a failed upload never costs the user the resume they had.
 */
export const POST = handle(async (request: Request) => {
  const user = await requireUser(request);
  await aiRateLimit(request, user);
  // Uploads use no monthly credit, so cap how often one account can have a PDF read.
  await rateLimit(
    [{ key: `upload:user:${user._id.toHexString()}`, limit: 10, windowSec: 86_400 }],
    "You've uploaded a lot of resumes today. Please try again tomorrow.",
  );
  const { resumes } = await collections();

  const form = await request.formData().catch(() => {
    throw new ApiError(400, "invalid_upload", "Upload a PDF file.");
  });
  const replaces = form.get("replaces");
  let old: ResumeDoc | null = null;
  if (replaces !== null) {
    old = typeof replaces === "string" && ObjectId.isValid(replaces) ? await resumes.findOne({ _id: new ObjectId(replaces), userId: user._id }) : null;
    if (!old) throw new ApiError(404, "not_found", "Resume not found.");
  }

  const count = await resumes.countDocuments({ userId: user._id });
  const { resumeVersions } = limitsFor(user);
  if (!old && count >= resumeVersions) {
    throw new ApiError(
      403,
      "resume_limit",
      resumeVersions === 1
        ? "The Free plan keeps one resume. Replace it, or upgrade to Pro for up to 5 versions."
        : `You can keep up to ${resumeVersions} resume versions. Delete one to add another.`,
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "invalid_upload", "Upload a PDF file.");
  if (file.size > MAX_BYTES) throw new ApiError(413, "file_too_large", "This PDF is over 5 MB. Try a smaller file.");

  const bytes = Buffer.from(await file.arrayBuffer());
  // Check the PDF signature, not just the claimed type.
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
    throw new ApiError(415, "not_pdf", "This file isn't a PDF. Export your resume as PDF and try again.");
  }

  const { parsed, ats } = await parseResumePdf(bytes);

  const rawLabel = form.get("label");
  const label = typeof rawLabel === "string" && rawLabel.trim() ? rawLabel.trim().slice(0, 40) : (old?.label ?? "My resume");
  const now = new Date();
  const doc: ResumeDoc = {
    _id: new ObjectId(),
    userId: user._id,
    label,
    fileName: file.name.slice(0, 120),
    fileUrl: null,
    parsed,
    ats,
    reviewedAt: null,
    isDefault: old ? old.isDefault : count === 0,
    createdAt: now,
    updatedAt: now,
  };
  await resumes.insertOne(doc);
  if (old) await deleteResume(user._id, old._id);
  return NextResponse.json({ resume: publicResume(doc) }, { status: 201 });
});
