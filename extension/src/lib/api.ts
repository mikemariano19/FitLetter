import type { Analysis, Application, ApplicationEvent, ApplicationStatus, Draft, InterviewPrep, MessageKind, Messages, SimilarApplication, JobPost, Limits, PaidPlan, PlanLimits, ReadProject, Resume, Tone, Usage, User } from "./types";
import type { PageJob } from "../content/parsers";
import type { HumanizeMode } from "./humanize";

// The local backend is a development fallback only; production builds must set VITE_API_URL (scripts/package.mjs checks).
const BASE = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:3000" : "")).replace(/\/$/, "");
export const TOKEN_KEY = "sessionToken";

/** The backend's public pages: privacy policy, terms. */
export const WEB_URL = BASE;

export type ApplicationPatch = {
  status?: ApplicationStatus;
  notes?: string;
  /** A new reminder date, or null to stop reminding. */
  followUpAt?: string | null;
  /** The user followed up: the server notes it and reminds again in two weeks. */
  followedUp?: true;
  /** When to ask "Did you send it?" again, or null to stop asking. */
  confirmAt?: string | null;
};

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
    throw new ApiError(0, "offline", "Can't reach FitLetter. Check your connection and try again.");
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
  /** Saves "My letter rules" (empty clears them). */
  saveLetterRules: (letterRules: string) => request<{ user: User }>("/api/me", { method: "PATCH", body: JSON.stringify({ letterRules }) }),
  me: () => request<{ user: User; limits: PlanLimits; usage: Usage; contactEmail?: string | null }>("/api/me"),
  /** RA 10173 access and portability: everything as one JSON file. */
  async exportData(): Promise<{ blob: Blob; fileName: string }> {
    const token = await getToken();
    let res: Response;
    try {
      res = await fetch(`${BASE}/api/account/export`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    } catch {
      throw new ApiError(0, "offline", "Can't reach FitLetter. Check your connection and try again.");
    }
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
      if (res.status === 401) await setToken(null);
      throw new ApiError(res.status, body?.error?.code ?? "server_error", body?.error?.message ?? "We couldn't prepare your data. Please try again.");
    }
    const fileName = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "fitletter-data.json";
    return { blob: await res.blob(), fileName };
  },
  deleteAccount: () => request<void>("/api/account", { method: "DELETE" }),
  listResumes: () => request<{ resumes: Resume[]; limits: Limits }>("/api/resumes"),
  /** With `replaces`, the new resume takes that one's place (name and default) once its PDF has been read. */
  uploadResume: (file: File, { label, replaces }: { label?: string; replaces?: string } = {}) => {
    const form = new FormData();
    form.append("file", file);
    if (label) form.append("label", label);
    if (replaces) form.append("replaces", replaces);
    return request<{ resume: Resume }>("/api/resumes", { method: "POST", body: form });
  },
  updateResume: (id: string, patch: { label?: string; parsed?: Resume["parsed"]; reviewed?: true; isDefault?: true }) =>
    request<{ resume: Resume }>(`/api/resumes/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteResume: (id: string) => request<void>(`/api/resumes/${id}`, { method: "DELETE" }),
  /** Reads a project from its link, or from pasted text, into project fields. Nothing is saved. */
  readProject: (input: { url?: string | null; text?: string | null }) =>
    request<{ project: ReadProject }>("/api/projects/read", { method: "POST", body: JSON.stringify(input) }),
  submitJob: (job: Omit<PageJob, "site" | "url"> & { site: JobPost["site"]; url: string | null }) =>
    request<{ job: JobPost }>("/api/jobs", { method: "POST", body: JSON.stringify(job) }),
  analyze: (jobPostId: string, resumeId?: string) =>
    request<{ analysis: Analysis; usage: Usage; cached: boolean }>("/api/analyses", {
      method: "POST",
      body: JSON.stringify({ jobPostId, resumeId }),
    }),
  tweaks: (analysisId: string) => request<{ analysis: Analysis }>(`/api/analyses/${analysisId}/tweaks`, { method: "POST" }),
  /** Answers to the employer's questions: the post's own (no question), one more, or one again (redo). One AI action. */
  answers: (analysisId: string, body: { question?: string; redo?: string } = {}) =>
    request<{ analysis: Analysis }>(`/api/analyses/${analysisId}/answers`, { method: "POST", body: JSON.stringify(body) }),
  removeAnswer: (analysisId: string, answerId: string) =>
    request<{ analysis: Analysis }>(`/api/analyses/${analysisId}/answers?answerId=${encodeURIComponent(answerId)}`, { method: "DELETE" }),
  markTweak: (analysisId: string, tweakId: string, applied: boolean) =>
    request<{ analysis: Analysis }>(`/api/analyses/${analysisId}/tweaks/${tweakId}`, {
      method: "PATCH",
      body: JSON.stringify({ applied }),
    }),
  /**
   * NFR-1: the letter streams in as it's written. onText gets the whole letter
   * so far each time it grows. Resolves with the saved draft.
   */
  async draft(
    analysisId: string,
    tone: Tone,
    onText?: (soFar: string) => void,
    /**
     * After the letter resolves: the letter reviewed and fixed in the background.
     * draft is null if nothing changed, the polish failed or the connection dropped.
     */
    onPolished?: (draftId: string, draft: Draft | null) => void,
  ): Promise<{ draft: Draft; versions: Draft[]; usage: Usage }> {
    const token = await getToken();
    let res: Response;
    try {
      res = await fetch(`${BASE}/api/drafts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/x-ndjson",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ analysisId, tone }),
      });
    } catch {
      throw new ApiError(0, "offline", "Can't reach FitLetter. Check your connection and try again.");
    }
    // Checks before writing starts (limits, tone) come back as an ordinary JSON error.
    if (!res.ok || !res.body || !(res.headers.get("content-type") ?? "").includes("ndjson")) {
      const body = (await res.json().catch(() => null)) as ({ error?: { code: string; message: string } } & { draft?: Draft; versions?: Draft[]; usage?: Usage }) | null;
      if (res.ok && body?.draft && body.usage) {
        // A plain JSON answer is polished already. A task, not a microtask: the caller handles the draft first.
        const done = body.draft;
        setTimeout(() => onPolished?.(done.id, null), 0);
        return { draft: done, versions: body.versions ?? [done], usage: body.usage };
      }
      if (res.status === 401) await setToken(null);
      throw new ApiError(res.status, body?.error?.code ?? "server_error", body?.error?.message ?? "Something went wrong. Please try again.");
    }

    type Event =
      | { type: "text"; text: string }
      | { type: "done"; draft: Draft; versions?: Draft[]; usage: Usage }
      | { type: "polished"; draftId: string; draft: Draft | null }
      | { type: "error"; error: { code: string; message: string } };
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    let letter = "";
    const lost = () => new ApiError(0, "stream_lost", "The connection dropped while writing. Please try again.");
    for (;;) {
      let chunk: ReadableStreamReadResult<string>;
      try {
        chunk = await reader.read();
      } catch {
        throw lost();
      }
      if (chunk.done) throw lost(); // the stream ended without "done"
      buffer += chunk.value;
      let nl: number;
      while ((nl = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line) continue;
        const ev = JSON.parse(line) as Event;
        if (ev.type === "text") {
          letter += ev.text;
          onText?.(letter);
        } else if (ev.type === "done") {
          // The letter is saved. Its polished version follows on the same stream; read it in the background.
          const draftId = ev.draft.id;
          void (async () => {
            let rest = buffer;
            try {
              for (;;) {
                const end = rest.indexOf("\n");
                if (end >= 0) {
                  const line = rest.slice(0, end).trim();
                  rest = rest.slice(end + 1);
                  const next = line ? (JSON.parse(line) as Event) : null;
                  if (next?.type === "polished") return onPolished?.(next.draftId, next.draft);
                  continue;
                }
                const c = await reader.read();
                if (c.done) break;
                rest += c.value;
              }
            } catch {
              // fall through: the letter stays as written
            }
            onPolished?.(draftId, null);
          })();
          return { draft: ev.draft, versions: ev.versions ?? [ev.draft], usage: ev.usage };
        } else if (ev.type === "error") {
          throw new ApiError(500, ev.error.code, ev.error.message);
        }
      }
    }
  },
  /** Humanize: rewrites the whole letter in one style. Uses one AI action. */
  humanizeDraft: (draftId: string, mode: HumanizeMode, text: string) =>
    request<{ draft: Draft; editsLeft: number }>(`/api/drafts/${draftId}/humanize`, { method: "POST", body: JSON.stringify({ mode, text }) }),
  /** Saved letter versions for one analysis, newest first. No credit used. */
  draftVersions: (analysisId: string) => request<{ versions: Draft[] }>(`/api/drafts?analysisId=${encodeURIComponent(analysisId)}`),
  listApplications: () => request<{ applications: Application[]; limit: number | null }>("/api/applications"),
  saveApplication: (draftId: string, letterText: string) =>
    request<{ application: Application; created: boolean }>("/api/applications", {
      method: "POST",
      body: JSON.stringify({ draftId, letterText }),
    }),
  getApplication: (id: string) =>
    request<{ application: Application; letterText: string; messages: Messages; prep: InterviewPrep | null }>(`/api/applications/${id}`),
  /** A follow-up or thank-you message from the letter that was sent. One AI action. */
  writeMessage: (id: string, kind: MessageKind) =>
    request<{ messages: Messages }>(`/api/applications/${id}/message`, { method: "POST", body: JSON.stringify({ kind }) }),
  /** Pro: interview questions with answers from the resume. One AI action. */
  prepareInterview: (id: string) => request<{ prep: InterviewPrep }>(`/api/applications/${id}/prep`, { method: "POST" }),
  updateApplication: (id: string, patch: ApplicationPatch) =>
    request<{ application: Application }>(`/api/applications/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteApplication: (id: string) => request<void>(`/api/applications/${id}`, { method: "DELETE" }),
  addEvent: (id: string, event: Omit<ApplicationEvent, "id">) =>
    request<{ application: Application }>(`/api/applications/${id}/events`, { method: "POST", body: JSON.stringify(event) }),
  deleteEvent: (id: string, eventId: string) =>
    request<{ application: Application }>(`/api/applications/${id}/events/${eventId}`, { method: "DELETE" }),
  /** Tracked jobs like this one: a saved job post, or the job read from the page. No credit used. */
  similar: (job: { jobPostId: string } | { title: string | null; company: string | null; description: string }) =>
    request<{ similar: SimilarApplication[] }>("/api/applications/similar", { method: "POST", body: JSON.stringify(job) }),
  startCheckout: (plan: PaidPlan) =>
    request<{ url: string }>("/api/billing/checkout", { method: "POST", body: JSON.stringify({ plan }) }),
  cancelSubscription: () =>
    request<{ user: User; limits: PlanLimits }>("/api/billing/cancel", { method: "POST", body: JSON.stringify({ reason: "other" }) }),
  payDue: () => request<{ url: string }>("/api/billing/pay-due", { method: "POST" }),
};
