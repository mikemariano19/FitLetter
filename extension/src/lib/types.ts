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
  summary: string | null;
  skills: string[];
  experience: Experience[];
  projects: Project[];
  education: Education[];
}

export interface Resume {
  id: string;
  label: string;
  fileName: string;
  parsed: ParsedResume;
  reviewed: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}
