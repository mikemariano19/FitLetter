import type { AnalysisDoc, ApplicationDoc, DraftDoc, JobPostDoc } from "./db";

export function publicJob(j: JobPostDoc) {
  return {
    id: j._id.toHexString(),
    site: j.site,
    url: j.url,
    title: j.title,
    company: j.company,
    location: j.location,
    meta: j.meta,
    requirements: j.requirements,
    niceToHave: j.niceToHave,
  };
}

export function publicAnalysis(a: AnalysisDoc) {
  return {
    id: a._id.toHexString(),
    jobPostId: a.jobPostId.toHexString(),
    resumeId: a.resumeId.toHexString(),
    score: a.score,
    met: a.met,
    gaps: a.gaps,
    tweaks: a.tweaks ?? null,
    createdAt: a.createdAt.toISOString(),
  };
}

export function publicDraft(d: DraftDoc) {
  return {
    id: d._id.toHexString(),
    analysisId: d.analysisId.toHexString(),
    tone: d.tone,
    text: d.text,
    sourcesUsed: d.sourcesUsed,
    highlights: d.highlights,
    warning: d.warning,
    version: d.version,
    createdAt: d.createdAt.toISOString(),
  };
}

export function publicApplication(a: ApplicationDoc, job: JobPostDoc | null) {
  return {
    id: a._id.toHexString(),
    status: a.status,
    notes: a.notes,
    appliedAt: a.appliedAt?.toISOString() ?? null,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
    job: job
      ? { id: job._id.toHexString(), site: job.site, url: job.url, title: job.title, company: job.company, location: job.location }
      : null,
  };
}
