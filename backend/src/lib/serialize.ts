import type { AnalysisDoc, ApplicationDoc, DraftDoc, JobPostDoc } from "./db";
import { CONFIRM_DELAY_MS } from "./tracker";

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
    /** null: read before these existed, not checked yet. */
    applySteps: j.applySteps ?? null,
    questions: j.questions ?? null,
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
    answers: a.answers ?? null,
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
    review: d.review ?? null,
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
    events: (a.events ?? [])
      .slice()
      .sort((x, y) => x.at.getTime() - y.at.getTime())
      .map((e) => ({ id: e.id, kind: e.kind, at: e.at.toISOString(), allDay: e.allDay, note: e.note })),
    followUpAt: a.followUpAt?.toISOString() ?? null,
    followedUpAt: a.followedUpAt?.toISOString() ?? null,
    // Rows from before the prompt existed: ask as if the letter was just copied when the row was made.
    confirmAt: (a.confirmAt === undefined ? new Date(a.createdAt.getTime() + CONFIRM_DELAY_MS) : a.confirmAt)?.toISOString() ?? null,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
    job: job
      ? { id: job._id.toHexString(), site: job.site, url: job.url, title: job.title, company: job.company, location: job.location }
      : null,
  };
}
