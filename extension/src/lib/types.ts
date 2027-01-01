// Mirrors the backend's public shapes (backend/src/lib/schemas.ts, session.ts, resumes.ts).

export type Plan = "free" | "pro_monthly" | "pro_yearly" | "pass";
export type PlanStatus = "active" | "past_due" | "canceled" | "expired";

export interface User {
  id: string;
  email: string;
  name: string | null;
  plan: Plan;
  planStatus: PlanStatus;
  planExpiresAt: string | null;
  /** Past due keeps Pro until then (BR-4). */
  graceEndsAt: string | null;
  /** A subscription that renews and can be canceled (FR-21). */
  renews: boolean;
  /** Has paid features right now; the server decides. */
  paid: boolean;
  /** "My letter rules", one per line; empty if none. */
  letterRules: string;
}

export interface Limits {
  resumeVersions: number;
}

export interface Experience {
  id: string;
  title: string;
  company: string;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  bullets: string[];
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  tech: string[];
  bullets: string[];
  /** A live app, site or repo, shown to recruiters in letters. */
  url?: string | null;
}

/** What FitLetter read from a project's link, for the user to check. */
export interface ReadProject {
  name: string;
  description: string | null;
  tech: string[];
  bullets: string[];
  url: string | null;
}

export interface Education {
  id: string;
  school: string;
  degree: string | null;
  field: string | null;
  startDate: string | null;
  endDate: string | null;
}

export interface ParsedResume {
  name: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  /** One main link: a portfolio, personal site or profile. */
  portfolioUrl?: string | null;
  summary: string | null;
  skills: string[];
  experience: Experience[];
  projects: Project[];
  education: Education[];
}

/** How well applicant tracking systems can read the resume file. */
export interface AtsCheck {
  friendly: boolean;
  issues: { problem: string; fix: string }[];
}

export interface Resume {
  id: string;
  label: string;
  fileName: string;
  parsed: ParsedResume;
  /** ATS check of the uploaded file; null for resumes uploaded before the check. */
  ats?: AtsCheck | null;
  reviewed: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export type Tone = "professional" | "friendly" | "concise";

export interface Usage {
  /** null = unlimited on this plan */
  matchChecksLeft: number | null;
  draftsLeft: number | null;
  resetsAt: string;
}

export interface PlanLimits extends Limits {
  /** Letter versions kept per job; a new one past this replaces the oldest. */
  letterVersions: number;
  /** Projects with a link, per resume. */
  projectLinks: number;
  matchChecks: number | null;
  drafts: number | null;
  tones: Tone[];
  trackerEntries: number | null;
}

export interface JobPost {
  id: string;
  site: "onlinejobs" | "linkedin" | "jobstreet" | "other" | "pasted";
  url: string | null;
  title: string;
  company: string | null;
  location: string | null;
  meta: Record<string, string>;
  requirements: string[];
  niceToHave: string[];
  /** What the post asks every applicant to do. null: not checked yet (read before this existed). */
  applySteps: ApplyStep[] | null;
  /** Questions the post asks applicants to answer, in its words. */
  questions: string[] | null;
}

export type ApplyStepKind = "include_phrase" | "start_with" | "subject_line" | "attach" | "video" | "answer_questions" | "apply_via" | "other";

/** An application instruction from the post, such as a code word or a subject line. */
export interface ApplyStep {
  kind: ApplyStepKind;
  /** What to do, in plain words. */
  action: string;
  /** The post's own words. */
  quote: string;
  /** The exact word, phrase or subject to use. */
  text: string | null;
  /** The letter carries it already. */
  inLetter: boolean;
}

/** An answer to one of the employer's questions, from resume facts. */
export interface ScreeningAnswer {
  id: string;
  question: string;
  answer: string;
  sources: string[];
  /** What only the user can fill in, or a number to check. */
  needsYou: string | null;
  fromPost: boolean;
}

export interface MetItem {
  requirement: string;
  kind: "required" | "nice";
  partial: boolean;
  source: string;
  evidence: string;
}

export interface GapItem {
  requirement: string;
  kind: "required" | "nice";
  tip: string;
}

/** FR-15 resume tweak. */
export interface Tweak {
  id: string;
  kind: "reword" | "add_skill" | "summary";
  source: string;
  before: string | null;
  after: string;
  why: string;
  applied: boolean;
}

export interface Analysis {
  id: string;
  jobPostId: string;
  resumeId: string;
  score: number;
  met: MetItem[];
  gaps: GapItem[];
  tweaks: Tweak[] | null;
  /** null until asked for. */
  answers: ScreeningAnswer[] | null;
  createdAt: string;
}

export interface Draft {
  id: string;
  analysisId: string;
  tone: Tone;
  text: string;
  sourcesUsed: string[];
  highlights: { text: string; source: string }[];
  warning: string | null;
  /** What to fix before sending; null if the check couldn't run. */
  review: ReviewNote[] | null;
  version: number;
  createdAt: string;
}

export interface ReviewNote {
  id: string;
  kind: "instructions" | "truth" | "undercut" | "gaps" | "opener" | "close" | "rules" | "tailor" | "company" | "employer" | "copy" | "missing" | "filler" | "proof" | "length" | "tone";
  /** must: fix before sending. should: would make it stronger. */
  severity: "must" | "should";
  quote: string | null;
  note: string;
  fixed: boolean;
}

export type ApplicationStatus = "drafted" | "applied" | "interview" | "offer" | "rejected";

export interface Application {
  id: string;
  status: ApplicationStatus;
  notes: string;
  appliedAt: string | null;
  /** Calendar dates for this job, soonest first. */
  events: ApplicationEvent[];
  /** When to nudge a follow-up while the job is still at Applied. null: no reminder. */
  followUpAt: string | null;
  followedUpAt: string | null;
  /** While Drafted: when to ask "Did you send it?". null: don't ask. */
  confirmAt: string | null;
  createdAt: string;
  updatedAt: string;
  job: Pick<JobPost, "id" | "site" | "url" | "title" | "company" | "location"> | null;
}

export type ApplicationEventKind = "interview" | "assessment" | "follow_up" | "other";

export interface ApplicationEvent {
  id: string;
  kind: ApplicationEventKind;
  /** Start time. All-day events sit at 9 AM Manila time on their day. */
  at: string;
  allDay: boolean;
  note: string;
}

/** A tracked job much like the one being looked at, so the user doesn't apply twice. */
export interface SimilarApplication {
  applicationId: string;
  kind: "same_post" | "same_role" | "same_company" | "similar_post";
  title: string;
  company: string | null;
  status: ApplicationStatus;
  appliedAt: string | null;
  createdAt: string;
}

export type PaidPlan = Exclude<Plan, "free">;

export type MessageKind = "follow_up" | "thank_you";

export interface WrittenMessage {
  subject: string;
  text: string;
  createdAt: string;
}

export type Messages = Record<MessageKind, WrittenMessage | null>;

/** Pro: likely questions for one job's interview, answered from the resume. */
export interface InterviewPrep {
  questions: { question: string; why: string; answer: string; sources: string[]; check: string | null }[];
  gaps: { gap: string; answer: string }[];
  toAsk: string[];
  createdAt: string;
}
