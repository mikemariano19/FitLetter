// Dev-only preview: fakes chrome.* and the backend so screens render in a normal tab.
// Open /dev/preview.html?state=signin|pending|upload|parsing|review|home|settings|empty
import type { Resume, User } from "../src/lib/types";

const state = new URLSearchParams(location.search).get("state") ?? "home";
const store: Record<string, unknown> = state === "signin" ? {} : { sessionToken: "dev" };
if (state === "pending") {
  delete store.sessionToken;
  store.pendingEmailLogin = { requestId: "x".repeat(30), email: "maria.santos@gmail.com", expiresAt: Date.now() + 9e5 };
}

(globalThis as unknown as { chrome: unknown }).chrome = {
  storage: {
    local: {
      get: async (k: string) => ({ [k]: store[k] }),
      set: async (o: Record<string, unknown>) => Object.assign(store, o),
      remove: async (k: string) => void delete store[k],
    },
  },
  identity: {
    getAuthToken: async () => ({ token: "g" }),
    removeCachedAuthToken: async () => {},
    clearAllCachedAuthTokens: async () => {},
  },
};

const user: User = { id: "1", email: "maria.santos@gmail.com", name: "Maria Santos", plan: "free", planStatus: "active", planExpiresAt: null };
const resume: Resume = {
  id: "r1",
  label: "My resume",
  fileName: "Maria_Santos_Resume_2026.pdf",
  reviewed: state === "home" || state === "settings",
  isDefault: true,
  createdAt: "2026-12-05T00:00:00Z",
  updatedAt: "2026-12-05T00:00:00Z",
  parsed: {
    name: "Maria Santos",
    email: "maria.santos@gmail.com",
    phone: "0917 555 0142",
    location: "Quezon City, Metro Manila",
    summary: "Customer support specialist with 4 years in BPO, moving into remote virtual assistant work.",
    skills: ["Customer support", "Zendesk", "Email writing", "Google Sheets", "Data entry", "Canva", "Shopee Seller Center", "Tagalog", "English", "Typing 70 wpm", "Calendar management", "Chat support", "Order processing", "Basic bookkeeping"],
    experience: [
      { id: "exp-1", title: "Customer Service Representative", company: "Concentrix", location: "Quezon City", startDate: "Mar 2022", endDate: "Present", bullets: ["Handled 60+ chat and email tickets a day for a US telecom account", "Kept a 94% customer satisfaction score for 18 months"] },
      { id: "exp-2", title: "Online Seller Assistant", company: "Lola Nena's Kakanin (Shopee)", location: null, startDate: "2020", endDate: "2022", bullets: ["Answered buyer chats and processed 300+ orders a month"] },
      { id: "exp-3", title: "Sales Clerk", company: "SM Department Store", location: "Fairview", startDate: "2019", endDate: "2020", bullets: [] },
    ],
    projects: [
      { id: "proj-1", name: "Shopee seller FAQ templates", description: "Saved reply templates that cut response time for a small shop.", tech: ["Google Docs", "Shopee"], bullets: [] },
      { id: "proj-2", name: "Barangay relief inventory sheet", description: null, tech: ["Google Sheets"], bullets: [] },
    ],
    education: [{ id: "edu-1", school: "Polytechnic University of the Philippines", degree: "BS Business Administration", field: "Marketing", startDate: "2015", endDate: "2019" }],
  },
};
if (state === "empty") resume.parsed = { ...resume.parsed, skills: [], experience: [], projects: [], education: [] };

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });

window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const method = init?.method ?? "GET";
  if (url.endsWith("/api/me")) return json({ user, limits: { resumeVersions: 1 } });
  if (url.endsWith("/api/resumes") && method === "GET")
    return json({ resumes: state === "upload" || state === "parsing" ? [] : [resume], limits: { resumeVersions: 1 } });
  if (url.endsWith("/api/resumes") && method === "POST") return new Promise<Response>(() => {});
  if (url.includes("/api/auth/email/poll")) return json({ status: "pending" });
  if (url.includes("/api/resumes/") && method === "PATCH") return json({ resume: { ...resume, reviewed: true } });
  return json({ ok: true });
};

if (state === "parsing") {
  // Kick an upload so the parsing screen shows.
  setTimeout(() => {
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) return;
    const dt = new DataTransfer();
    dt.items.add(new File(["%PDF-1.7"], "Maria_Santos_Resume_2026.pdf", { type: "application/pdf" }));
    input.files = dt.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, 300);
}
