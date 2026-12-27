import type { ObjectId } from "mongodb";
import { collections, type ResumeDoc } from "./db";

export function publicResume(r: ResumeDoc) {
  return {
    id: r._id.toHexString(),
    label: r.label,
    fileName: r.fileName,
    parsed: r.parsed,
    ats: r.ats ?? null,
    reviewed: r.reviewedAt !== null,
    isDefault: r.isDefault,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

/**
 * Deletes a resume with the matches and letters made from it. Tracker rows keep
 * their own copy of the letter. Returns false if the user has no such resume.
 */
export async function deleteResume(userId: ObjectId, _id: ObjectId): Promise<boolean> {
  const { resumes, analyses, drafts } = await collections();
  const deleted = await resumes.findOneAndDelete({ _id, userId });
  if (!deleted) return false;
  const gone = await analyses.find({ userId, resumeId: _id }, { projection: { _id: 1 } }).toArray();
  await drafts.deleteMany({ userId, analysisId: { $in: gone.map((a) => a._id) } });
  await analyses.deleteMany({ userId, resumeId: _id });
  // A deleted default hands it to the newest one left, unless its replacement already has it.
  if (deleted.isDefault && !(await resumes.findOne({ userId, isDefault: true }))) {
    const next = await resumes.find({ userId }).sort({ createdAt: -1 }).limit(1).next();
    if (next) await resumes.updateOne({ _id: next._id }, { $set: { isDefault: true } });
  }
  return true;
}
