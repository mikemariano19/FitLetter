import type { Analysis, Application, ApplicationStatus, Draft, JobPost, Limits, PaidPlan, PlanLimits, Resume, Tone, Usage, User } from "./types";
import type { PageJob } from "../content/parsers";

const BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "http://localhost:3000";
const TOKEN_KEY = "sessionToken";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function getToken(): Promise<string | null> {
  const { [TOKEN_KEY]: token } = await chrome.storage.local.get(TOKEN_KEY);
  return typeof token === "string" ? token : null;
}

export async function setToken(token: string | null): Promise<void> {
  if (token) await chrome.storage.local.set({ [TOKEN_KEY]: token });
  else await chrome.storage.local.remove(TOKEN_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, "offline", "Can't reach LetterFit. Check your connection and try again.");
  }

  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
  if (!res.ok) {
    if (res.status === 401) await setToken(null);
    throw new ApiError(res.status, body?.error?.code ?? "server_error", body?.error?.message ?? "Something went wrong. Please try again.");
  }
  return body as T;
}

export const api = {
  signInWithGoogle: (accessToken: string) =>
    request<{ token: string; user: User }>("/api/auth/google", { method: "POST", body: JSON.stringify({ accessToken }) }),
  startEmailSignIn: (email: string) =>
    request<{ requestId: string; expiresInSeconds: number }>("/api/auth/email/start", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  pollEmailSignIn: (requestId: string) =>
    request<{ status: "pending" } | { status: "signed_in"; token: string; user: User }>("/api/auth/email/poll", {
      method: "POST",
      body: JSON.stringify({ requestId }),
    }),
  me: () => request<{ user: User; limits: PlanLimits; usage: Usage }>("/api/me"),
  deleteAccount: () => request<void>("/api/account", { method: "DELETE" }),
  listResumes: () => request<{ resumes: Resume[]; limits: Limits }>("/api/resumes"),
  uploadResume: (file: File, label?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (label) form.append("label", label);
    return request<{ resume: Resume }>("/api/resumes", { method: "POST", body: form });
  },
  updateResume: (id: string, patch: { label?: string; parsed?: Resume["parsed"]; reviewed?: true; isDefault?: true }) =>
    request<{ resume: Resume }>(`/api/resumes/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteResume: (id: string) => request<void>(`/api/resumes/${id}`, { method: "DELETE" }),
  submitJob: (job: Omit<PageJob, "site" | "url"> & { site: JobPost["site"]; url: string | null }) =>
    request<{ job: JobPost }>("/api/jobs", { method: "POST", body: JSON.stringify(job) }),
  analyze: (jobPostId: string, resumeId?: string) =>
    request<{ analysis: Analysis; usage: Usage; cached: boolean }>("/api/analyses", {
      method: "POST",
      body: JSON.stringify({ jobPostId, resumeId }),
    }),
  tweaks: (analysisId: string) => request<{ analysis: Analysis }>(`/api/analyses/${analysisId}/tweaks`, { method: "POST" }),
  markTweak: (analysisId: string, tweakId: string, applied: boolean) =>
    request<{ analysis: Analysis }>(`/api/analyses/${analysisId}/tweaks/${tweakId}`, {
      method: "PATCH",
      body: JSON.stringify({ applied }),
    }),
  draft: (analysisId: string, tone: Tone) =>
    request<{ draft: Draft; usage: Usage }>("/api/drafts", { method: "POST", body: JSON.stringify({ analysisId, tone }) }),
  listApplications: () => request<{ applications: Application[]; limit: number | null }>("/api/applications"),
  saveApplication: (draftId: string, letterText: string) =>
    request<{ application: Application; created: boolean }>("/api/applications", {
      method: "POST",
      body: JSON.stringify({ draftId, letterText }),
    }),
  getApplication: (id: string) => request<{ application: Application; letterText: string }>(`/api/applications/${id}`),
  updateApplication: (id: string, patch: { status?: ApplicationStatus; notes?: string }) =>
    request<{ application: Application }>(`/api/applications/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteApplication: (id: string) => request<void>(`/api/applications/${id}`, { method: "DELETE" }),
  startCheckout: (plan: PaidPlan) =>
    request<{ url: string }>("/api/billing/checkout", { method: "POST", body: JSON.stringify({ plan }) }),
  cancelSubscription: () =>
    request<{ user: User; limits: PlanLimits }>("/api/billing/cancel", { method: "POST", body: JSON.stringify({ reason: "other" }) }),
  payDue: () => request<{ url: string }>("/api/billing/pay-due", { method: "POST" }),
};
