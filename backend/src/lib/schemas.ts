import { z } from "zod";

/**
 * Parsed resume. Every entry carries an `id` (exp-1, proj-2, ...) so later
 * match results and drafts can cite exactly where a fact came from (FR-9, FR-12).
 */
export const ExperienceSchema = z.object({
  id: z.string(),
  title: z.string(),
  company: z.string(),
  location: z.string().nullable(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  bullets: z.array(z.string()),
});

export const ProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  tech: z.array(z.string()),
  bullets: z.array(z.string()),
  /** A live app, site or repo. Optional: resumes saved before links existed have none. */
  url: z.string().max(500).nullish(),
});

/** What FitLetter reads from a project's link, for the user to confirm before saving. */
export const ReadProjectSchema = z.object({
  readable: z.boolean(),
  name: z.string(),
  description: z.string().nullable(),
  tech: z.array(z.string()),
  bullets: z.array(z.string()),
});
export type ReadProject = z.infer<typeof ReadProjectSchema>;

export const EducationSchema = z.object({
  id: z.string(),
  school: z.string(),
  degree: z.string().nullable(),
  field: z.string().nullable(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
});

export const ParsedResumeSchema = z.object({
  name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  location: z.string().nullable(),
  /** One main link: a portfolio, personal site or profile. Older resumes have none. */
  portfolioUrl: z.string().max(500).nullish(),
  summary: z.string().nullable(),
  skills: z.array(z.string()),
  experience: z.array(ExperienceSchema),
  projects: z.array(ProjectSchema),
  education: z.array(EducationSchema),
});

export type ParsedResume = z.infer<typeof ParsedResumeSchema>;

/**
 * How well applicant tracking systems (ATS) can read the resume file, checked
 * when it is uploaded. Recommendations are shown only when it isn't friendly.
 */
export const AtsIssueSchema = z.object({
  /** What in the file trips up an ATS, in plain words. */
  problem: z.string(),
  /** What to change in the resume file. */
  fix: z.string(),
});
export const AtsCheckSchema = z.object({
  friendly: z.boolean(),
  issues: z.array(AtsIssueSchema),
});
export type AtsCheck = z.infer<typeof AtsCheckSchema>;

/** What the model returns: the same shape without ids (the server assigns them). */
export const ExtractedResumeSchema = z.object({
  ats: AtsCheckSchema,
  name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  location: z.string().nullable(),
  portfolioUrl: z.string().nullable(),
  summary: z.string().nullable(),
  skills: z.array(z.string()),
  experience: z.array(ExperienceSchema.omit({ id: true })),
  projects: z.array(ProjectSchema.omit({ id: true, url: true }).extend({ url: z.string().nullable() })),
  education: z.array(EducationSchema.omit({ id: true })),
});

export const ResumePatchSchema = z
  .object({
    label: z.string().trim().min(1).max(40).optional(),
    parsed: ParsedResumeSchema.optional(),
    reviewed: z.literal(true).optional(),
    isDefault: z.literal(true).optional(),
  })
  .strict();

/* ---------- Milestone 2: job posts, match, draft ---------- */

export const SITES = ["onlinejobs", "linkedin", "jobstreet", "other", "pasted"] as const;

export const JobInputSchema = z.object({
  site: z.enum(SITES),
  url: z.url().max(2000).nullable(),
  title: z.string().trim().max(200).nullable(),
  company: z.string().trim().max(200).nullable(),
  location: z.string().trim().max(200).nullable(),
  description: z
    .string()
    .trim()
    .min(80, "Paste the full job description, not just the title.")
    .max(30000, "This job description is too long. Paste only the job details."),
  meta: z.record(z.string().max(40), z.string().max(200)).optional(),
});
export type JobInput = z.infer<typeof JobInputSchema>;

/** What a post asks every applicant to do, beyond the job itself (a code word, a subject line, a video). */
export const APPLY_STEP_KINDS = ["include_phrase", "start_with", "subject_line", "attach", "video", "answer_questions", "apply_via", "other"] as const;
export type ApplyStepKind = (typeof APPLY_STEP_KINDS)[number];

/** Extract step (SRD §9.1). */
export const ExtractedJobSchema = z.object({
  title: z.string(),
  company: z.string().nullable(),
  requirements: z.array(z.string()),
  niceToHave: z.array(z.string()),
  tone: z.enum(["formal", "neutral", "casual"]),
  applySteps: z.array(
    z.object({
      kind: z.enum(APPLY_STEP_KINDS),
      action: z.string(),
      quote: z.string(),
      text: z.string().nullable(),
    }),
  ),
  questions: z.array(z.string()),
});
export type ExtractedJob = z.infer<typeof ExtractedJobSchema>;

/**
 * One application instruction, checked against the post's own words.
 * inLetter: the letter itself carries it (a code word or a set first line).
 */
export interface ApplyStep {
  kind: ApplyStepKind;
  /** What to do, to the job seeker: "Start your message with the word Banana". */
  action: string;
  /** The post's own words, so the user can see it's real. */
  quote: string;
  /** The exact word, phrase or subject line to use, if the post gives one. */
  text: string | null;
  inLetter: boolean;
}

/** Match step (SRD §9.2), one verdict per requirement as the model sees it. */
export const MatchVerdictSchema = z.object({
  verdicts: z.array(
    z.object({
      requirement: z.string(),
      kind: z.enum(["required", "nice"]),
      status: z.enum(["met", "partial", "gap"]),
      source: z.string().nullable(),
      evidence: z.string().nullable(),
      tip: z.string().nullable(),
    }),
  ),
});
export type MatchVerdicts = z.infer<typeof MatchVerdictSchema>;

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

export const TONES = ["professional", "friendly", "concise"] as const;
export type Tone = (typeof TONES)[number];

/** Write step (SRD §9.3). */
export const WrittenLetterSchema = z.object({
  letter: z.string(),
  sourcesUsed: z.array(z.string()),
  highlights: z.array(z.object({ text: z.string(), source: z.string() })),
});
export type WrittenLetter = z.infer<typeof WrittenLetterSchema>;

/** Review step: what to fix before the letter is sent. */
export const REVIEW_KINDS = ["instructions", "truth", "undercut", "gaps", "opener", "close", "rules", "tailor", "company", "missing", "filler", "proof", "employer", "copy", "length", "tone"] as const;
export type ReviewKind = (typeof REVIEW_KINDS)[number];

export const LetterReviewSchema = z.object({
  notes: z.array(
    z.object({
      kind: z.enum(REVIEW_KINDS),
      severity: z.enum(["must", "should"]),
      quote: z.string().nullable(),
      note: z.string(),
      /** False when the model found the part fine after all; those notes are dropped. */
      needsChange: z.boolean(),
      /** The problem as a general rule for any letter to this kind of job. No personal details. */
      lesson: z.string().nullable(),
    }),
  ),
});

export interface ReviewNote {
  id: string;
  kind: ReviewKind;
  /** must: breaks a rule, fix before sending. should: would make it stronger. */
  severity: "must" | "should";
  /** The exact letter text the note is about, if any. */
  quote: string | null;
  note: string;
  fixed: boolean;
  /** The same problem as an anonymous rule for related jobs (stored, never shown). */
  lesson?: string | null;
}

/** "My letter rules": up to 12 lines, 1,000 characters. Blank lines are dropped. */
export const LETTER_RULES_MAX = { chars: 1_000, lines: 12 };
export const LetterRulesSchema = z
  .string()
  .max(LETTER_RULES_MAX.chars, `Keep your rules under ${LETTER_RULES_MAX.chars.toLocaleString("en-US")} characters.`)
  .transform((s) =>
    s
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .join("\n"),
  )
  .refine((s) => !s || s.split("\n").length <= LETTER_RULES_MAX.lines, `Keep it to ${LETTER_RULES_MAX.lines} rules or fewer.`);

export const FixedLetterSchema = z.object({ letter: z.string() });

/** The letter text after a fix or a manual edit (FitLetter never pastes it anywhere). */
export const LetterTextSchema = z.string().trim().min(20).max(8_000);

// ── Tracker (FR-16 to FR-18) ────────────────────────────────────────────────
export const APPLICATION_STATUSES = ["drafted", "applied", "interview", "offer", "rejected"] as const;

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid id.");

/** FR-16: sent when the user copies a letter. */
export const ApplicationCreateSchema = z.object({
  draftId: objectId,
  letterText: z.string().trim().min(1).max(20_000),
});

/** FR-17: status and notes. */
export const ApplicationPatchSchema = z
  .object({
    status: z.enum(APPLICATION_STATUSES).optional(),
    notes: z.string().max(2_000).optional(),
    /** A new reminder date, or null to stop reminding. */
    followUpAt: z.iso.datetime({ offset: true }).nullable().optional(),
    /** The user followed up: note it and remind again later. */
    followedUp: z.literal(true).optional(),
    /** When to ask "Did you send it?" again, or null to stop asking. */
    confirmAt: z.iso.datetime({ offset: true }).nullable().optional(),
  })
  .refine((p) => Object.values(p).some((v) => v !== undefined), "Nothing to update.");

/** Calendar: one dated event on a tracked job. */
export const APPLICATION_EVENT_KINDS = ["interview", "assessment", "follow_up", "other"] as const;
export const ApplicationEventSchema = z.object({
  kind: z.enum(APPLICATION_EVENT_KINDS),
  at: z.iso.datetime({ offset: true }),
  allDay: z.boolean(),
  note: z.string().trim().max(500).default(""),
});

/** Similar-application check: a job by id, or one read from the page before it is saved. */
export const SimilarSchema = z.union([
  z.object({ jobPostId: objectId }),
  z.object({
    title: z.string().max(300).nullable(),
    company: z.string().max(300).nullable(),
    description: z.string().max(30_000),
  }),
]);

// ── Billing (section 5.4) ───────────────────────────────────────────────────
export const PAID_PLANS = ["pro_monthly", "pro_yearly", "pass"] as const;
export const CheckoutSchema = z.object({ plan: z.enum(PAID_PLANS) });
export const CancelSchema = z.object({
  reason: z.enum(["too_expensive", "missing_features", "switched_service", "unused", "other"]).default("other"),
});

// ── Resume tweaks (FR-15) ───────────────────────────────────────────────────
export const SuggestedTweaksSchema = z.object({
  tweaks: z.array(
    z.object({
      kind: z.enum(["reword", "add_skill", "summary"]),
      source: z.string(),
      before: z.string().nullable(),
      after: z.string(),
      why: z.string(),
    }),
  ),
});
export interface Tweak {
  id: string;
  kind: "reword" | "add_skill" | "summary";
  source: string;
  before: string | null;
  after: string;
  why: string;
  applied: boolean;
}

// ── Screening answers ───────────────────────────────────────────────────────
export const ScreeningAnswersSchema = z.object({
  answers: z.array(
    z.object({
      question: z.string(),
      answer: z.string(),
      sources: z.array(z.string()),
      needsYou: z.string().nullable(),
    }),
  ),
});
/** An answer to one question the employer asks, from resume facts only. */
export interface ScreeningAnswer {
  id: string;
  question: string;
  answer: string;
  sources: string[];
  /** What only the user can fill in ([brackets] in the answer), or a number to check. */
  needsYou: string | null;
  /** From the post, or added by the user. */
  fromPost: boolean;
}
export const ScreeningQuestionSchema = z.string().trim().min(5, "Type the whole question.").max(500, "Keep the question under 500 characters.");
/** Questions answered per job, the post's and the user's together. */
export const MAX_ANSWERS = 10;

// ── Follow-up and thank-you messages ────────────────────────────────────────
export const MESSAGE_KINDS = ["follow_up", "thank_you"] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];
export const WrittenMessageSchema = z.object({ subject: z.string(), message: z.string() });
export interface SavedMessage {
  subject: string;
  text: string;
  createdAt: Date;
}

// ── Interview prep (Pro) ────────────────────────────────────────────────────
export const InterviewPrepSchema = z.object({
  questions: z.array(z.object({ question: z.string(), why: z.string(), answer: z.string(), sources: z.array(z.string()) })),
  gaps: z.array(z.object({ gap: z.string(), answer: z.string() })),
  toAsk: z.array(z.string()),
});
export interface InterviewPrep {
  questions: { question: string; why: string; answer: string; sources: string[]; check: string | null }[];
  gaps: { gap: string; answer: string }[];
  toAsk: string[];
  createdAt: Date;
}
