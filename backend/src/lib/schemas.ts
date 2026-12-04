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
});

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
  summary: z.string().nullable(),
  skills: z.array(z.string()),
  experience: z.array(ExperienceSchema),
  projects: z.array(ProjectSchema),
  education: z.array(EducationSchema),
});

export type ParsedResume = z.infer<typeof ParsedResumeSchema>;

/** What the model returns: the same shape without ids (the server assigns them). */
export const ExtractedResumeSchema = z.object({
  name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  location: z.string().nullable(),
  summary: z.string().nullable(),
  skills: z.array(z.string()),
  experience: z.array(ExperienceSchema.omit({ id: true })),
  projects: z.array(ProjectSchema.omit({ id: true })),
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
