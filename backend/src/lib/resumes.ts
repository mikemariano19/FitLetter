import type { ResumeDoc } from "./db";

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
