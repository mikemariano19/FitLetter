import { MongoClient, type Collection, type Db, type ObjectId } from "mongodb";
import { env } from "./env";
import type { ApplyStep, AtsCheck, GapItem, InterviewPrep, MessageKind, MetItem, ParsedResume, ReviewKind, ReviewNote, SavedMessage, ScreeningAnswer, Tone, Tweak } from "./schemas";

export type Plan = "free" | "pro_monthly" | "pro_yearly" | "pass";
export type PlanStatus = "active" | "past_due" | "canceled" | "expired";

export interface UserDoc {
  _id: ObjectId;
  email: string;
  name: string | null;
  authProvider: "google" | "email";
  googleSub?: string;
  plan: Plan;
  planStatus: PlanStatus;
  /** Active subscription: next billing date. Pass or canceled: when paid access ends. */
  planExpiresAt: Date | null;
  /** PayMongo customer, created on the first subscription checkout. */
  paymongoCustomerId?: string | null;
  /** Current PayMongo subscription (subs_...). */
  subscriptionId?: string | null;
  /** BR-4: past_due keeps Pro until this moment. */
  graceEndsAt?: Date | null;
  /** First paid moment, for BR-8 refund eligibility. */
  paidSince?: Date | null;
  /** planExpiresAt value the last reminder email was sent for (BR-6, BR-7). */
  reminderSentFor?: Date | null;
  /** The user's own do's and don'ts for their letters, one per line. Applied to writing, review and fixes. */
  letterRules?: string | null;
  /** Last signed-in request, to the hour. Weekly active users (SRD 11.2). */
  lastSeenAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ResumeDoc {
  _id: ObjectId;
  userId: ObjectId;
  label: string;
  fileName: string;
  /** Not stored yet: see open question "keep resume files after parsing?" */
  fileUrl: string | null;
  parsed: ParsedResume;
  /** ATS check of the uploaded file. Resumes uploaded before the check have none. */
  ats?: AtsCheck | null;
  /** Set once the user has reviewed the parsed data (FR-5). Unreviewed resumes are not used for drafts. */
  reviewedAt: Date | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface LoginRequestDoc {
  _id: ObjectId;
  /** Secret held by the extension; it polls with this. */
  requestId: string;
  /** SHA-256 of the token sent by email. */
  tokenHash: string;
  email: string;
  verifiedAt: Date | null;
  expiresAt: Date;
  createdAt: Date;
}

export interface JobPostDoc {
  _id: ObjectId;
  userId: ObjectId;
  site: "onlinejobs" | "linkedin" | "jobstreet" | "other" | "pasted";
  url: string | null;
  /** SHA-256 of the description: the extract step runs once per distinct post. */
  contentHash: string;
  title: string;
  company: string | null;
  location: string | null;
  description: string;
  meta: Record<string, string>;
  requirements: string[];
  niceToHave: string[];
  tone: "formal" | "neutral" | "casual";
  /** What the post asks every applicant to do. Missing on posts read before this existed: read on the next open. */
  applySteps?: ApplyStep[];
  /** Questions the post asks applicants to answer, in its own words. */
  questions?: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface AnalysisDoc {
  _id: ObjectId;
  userId: ObjectId;
  resumeId: ObjectId;
  jobPostId: ObjectId;
  /** resume.updatedAt when scored; a newer resume edit means a fresh analysis. */
  resumeVersion: Date;
  score: number;
  met: MetItem[];
  gaps: GapItem[];
  /** FR-15: generated on request, for this resume version and job. */
  tweaks?: Tweak[] | null;
  /** Answers to the post's questions and the user's own, on request. */
  answers?: ScreeningAnswer[] | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DraftDoc {
  _id: ObjectId;
  userId: ObjectId;
  analysisId: ObjectId;
  tone: Tone;
  text: string;
  sourcesUsed: string[];
  highlights: { text: string; source: string }[];
  warning: string | null;
  /** Review notes for `text`; null if the review couldn't run. Older drafts have none. */
  review?: ReviewNote[] | null;
  /** Fixes and re-checks used on this letter (capped per letter). */
  aiEdits?: number;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/** What the review keeps finding in one user's letters, so the next letter avoids it from the start. */
export interface LessonDoc {
  _id: ObjectId;
  userId: ObjectId;
  kind: ReviewKind;
  /** Letters (and fixes) this problem showed up in. */
  count: number;
  /** The latest few review notes of this kind, newest last. */
  examples: { note: string; quote: string | null; at: Date }[];
  lastSeenAt: Date;
  createdAt: Date;
}

/**
 * A rule learned from any user's letter review, shared with letters for related
 * jobs. Anonymous: no user id, and the text is checked for personal details.
 * Removed 120 days after it was last seen.
 */
export interface SharedLessonDoc {
  _id: ObjectId;
  /** Job type from job-category.ts, such as "software" or "support". */
  category: string;
  kind: ReviewKind;
  lesson: string;
  /** Normalized text, so the same rule is counted, not stored twice. */
  key: string;
  count: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
}

/** Anonymous daily counts of review problems across all users. No user id, no letter text. */
export interface ReviewStatDoc {
  _id: ObjectId;
  day: Date;
  kind: ReviewKind;
  severity: "must" | "should";
  /** first: the first draft's review. final: the review after the automatic fix. fixed, recheck: from the old Fix and Check again buttons (no longer written; kept for past stats). */
  stage: "first" | "final" | "fixed" | "recheck";
  count: number;
}

export interface UsageDoc {
  _id: ObjectId;
  userId: ObjectId;
  periodStart: Date;
  matchChecks: number;
  drafts: number;
  aiActions: number;
  /** Letters copied from the panel (SRD 11.2: drafts copied per draft generated). */
  copies?: number;
  /** NFR-4: tokens by model, from lib/meter.ts. No prompt or reply content. */
  tokens?: Record<string, { input?: number; output?: number; calls?: number }>;
  createdAt: Date;
  updatedAt: Date;
}

/** SEC-6: one fixed rate-limit window. MongoDB removes it once it expires. */
export interface RateLimitDoc {
  _id: ObjectId;
  key: string;
  count: number;
  expiresAt: Date;
}

export type ApplicationStatus = "drafted" | "applied" | "interview" | "offer" | "rejected";

/** FR-16 to FR-18: one tracker row per job post. */
export interface ApplicationDoc {
  _id: ObjectId;
  userId: ObjectId;
  jobPostId: ObjectId;
  draftId: ObjectId | null;
  /** The letter exactly as the user copied it, edits included. */
  letterText: string;
  status: ApplicationStatus;
  notes: string;
  appliedAt: Date | null;
  /** Calendar: interviews and other dates for this job. Missing on rows made before the calendar. */
  events?: ApplicationEvent[];
  /** When to remind the user to follow up, while the job is still at Applied. null: no reminder. */
  followUpAt?: Date | null;
  /** The last time the user said they followed up. */
  followedUpAt?: Date | null;
  /**
   * While Drafted: when to ask "Did you send it?". Copying a letter isn't
   * applying, and reminders only start once the job is Applied. null: don't ask.
   */
  confirmAt?: Date | null;
  /** The last follow-up and thank-you message written for this job. */
  messages?: Partial<Record<MessageKind, SavedMessage>>;
  /** Pro: likely interview questions with answers from the resume. */
  prep?: InterviewPrep | null;
  createdAt: Date;
  updatedAt: Date;
}

export type ApplicationEventKind = "interview" | "assessment" | "follow_up" | "other";

/** One dated item on the user's calendar, tied to a tracked job. */
export interface ApplicationEvent {
  id: string;
  kind: ApplicationEventKind;
  /** The instant it starts. All-day events sit at 9 AM Manila time on their day. */
  at: Date;
  allDay: boolean;
  /** Where, who, a link: whatever the user wants to see on the day. */
  note: string;
  createdAt: Date;
}

/** One upgrade attempt. Links PayMongo objects back to the user. */
export interface CheckoutDoc {
  _id: ObjectId;
  userId: ObjectId;
  plan: "pro_monthly" | "pro_yearly" | "pass";
  /** pass: hosted checkout session. subscription: first invoice. invoice: paying a past-due invoice. */
  kind: "pass" | "subscription" | "invoice";
  /** Unguessable id used in the pay and done page URLs. */
  token: string;
  checkoutSessionId: string | null;
  subscriptionId: string | null;
  paymentIntentId: string | null;
  status: "pending" | "paid";
  createdAt: Date;
  updatedAt: Date;
}

/** BR-9 and section 8: every webhook event, stored once by event id. Kept after account deletion for accounting (SEC-7). */
export interface PaymentDoc {
  _id: ObjectId;
  provider: "paymongo";
  eventId: string;
  type: string;
  livemode: boolean;
  userId: ObjectId | null;
  amount: number | null;
  currency: string | null;
  status: string | null;
  raw: unknown;
  processedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface Collections {
  users: Collection<UserDoc>;
  resumes: Collection<ResumeDoc>;
  loginRequests: Collection<LoginRequestDoc>;
  jobPosts: Collection<JobPostDoc>;
  analyses: Collection<AnalysisDoc>;
  drafts: Collection<DraftDoc>;
  usage: Collection<UsageDoc>;
  applications: Collection<ApplicationDoc>;
  checkouts: Collection<CheckoutDoc>;
  payments: Collection<PaymentDoc>;
  rateLimits: Collection<RateLimitDoc>;
  lessons: Collection<LessonDoc>;
  reviewStats: Collection<ReviewStatDoc>;
  sharedLessons: Collection<SharedLessonDoc>;
}

const globalForMongo = globalThis as unknown as { _fitletterMongo?: Promise<Db> };

async function connect(): Promise<Db> {
  const client = new MongoClient(env.mongoUri);
  await client.connect();
  const db = client.db(env.mongoDb);
  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("resumes").createIndex({ userId: 1, createdAt: -1 }),
    db.collection("loginRequests").createIndex({ requestId: 1 }, { unique: true }),
    db.collection("loginRequests").createIndex({ tokenHash: 1 }, { unique: true }),
    // MongoDB deletes expired login requests on its own.
    db.collection("loginRequests").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("jobPosts").createIndex({ userId: 1, contentHash: 1 }, { unique: true }),
    db.collection("analyses").createIndex({ resumeId: 1, jobPostId: 1 }, { unique: true }),
    db.collection("drafts").createIndex({ analysisId: 1, version: -1 }),
    db.collection("usage").createIndex({ userId: 1, periodStart: 1 }, { unique: true }),
    db.collection("applications").createIndex({ userId: 1, jobPostId: 1 }, { unique: true }),
    db.collection("applications").createIndex({ userId: 1, updatedAt: -1 }),
    db.collection("checkouts").createIndex({ token: 1 }, { unique: true }),
    db.collection("checkouts").createIndex({ subscriptionId: 1 }),
    db.collection("payments").createIndex({ eventId: 1 }, { unique: true }),
    db.collection("users").createIndex({ subscriptionId: 1 }),
    db.collection("rateLimits").createIndex({ key: 1 }, { unique: true }),
    db.collection("lessons").createIndex({ userId: 1, kind: 1 }, { unique: true }),
    db.collection("reviewStats").createIndex({ day: 1, kind: 1, severity: 1, stage: 1 }, { unique: true }),
    db.collection("sharedLessons").createIndex({ category: 1, key: 1 }, { unique: true }),
    db.collection("sharedLessons").createIndex({ category: 1, count: -1 }),
    // Rules nobody has hit for 120 days fade out.
    db.collection("sharedLessons").createIndex({ lastSeenAt: 1 }, { expireAfterSeconds: 120 * 86400 }),
    db.collection("rateLimits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
  return db;
}

export async function getDb(): Promise<Db> {
  globalForMongo._fitletterMongo ??= connect().catch((err) => {
    globalForMongo._fitletterMongo = undefined;
    throw err;
  });
  return globalForMongo._fitletterMongo;
}

export async function collections(): Promise<Collections> {
  const db = await getDb();
  return {
    users: db.collection<UserDoc>("users"),
    resumes: db.collection<ResumeDoc>("resumes"),
    loginRequests: db.collection<LoginRequestDoc>("loginRequests"),
    jobPosts: db.collection<JobPostDoc>("jobPosts"),
    analyses: db.collection<AnalysisDoc>("analyses"),
    drafts: db.collection<DraftDoc>("drafts"),
    usage: db.collection<UsageDoc>("usage"),
    applications: db.collection<ApplicationDoc>("applications"),
    checkouts: db.collection<CheckoutDoc>("checkouts"),
    payments: db.collection<PaymentDoc>("payments"),
    rateLimits: db.collection<RateLimitDoc>("rateLimits"),
    lessons: db.collection<LessonDoc>("lessons"),
    reviewStats: db.collection<ReviewStatDoc>("reviewStats"),
    sharedLessons: db.collection<SharedLessonDoc>("sharedLessons"),
  };
}
