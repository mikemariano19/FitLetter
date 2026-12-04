import type { ResumeDoc } from "./db";

export function publicResume(r: ResumeDoc) {
  return {
    id: r._id.toHexString(),
    label: r.label,
    fileName: r.fileName,
    parsed: r.parsed,
    reviewed: r.reviewedAt !== null,
    isDefault: r.isDefault,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}
