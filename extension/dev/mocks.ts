// Dev-only preview: fakes chrome.* and the backend so screens render in a normal tab.
// Open /dev/preview.html?state=signin|pending|upload|parsing|review|home|settings|empty|job|match|draft|nojob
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
  tabs: {
    query: async () => [state === "nojob" ? { id: 1, url: undefined } : { id: 1, url: "https://www.onlinejobs.ph/jobseekers/job/virtual-assistant-customer-support-1770001" }],
    sendMessage: async () => (state === "nojob" ? undefined : { job: pageJob }),
    onActivated: { addListener() {}, removeListener() {} },
    onUpdated: { addListener() {}, removeListener() {} },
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
  reviewed: !["review", "empty"].includes(state),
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

const pageJob = {
  site: "onlinejobs",
  url: "https://www.onlinejobs.ph/jobseekers/job/virtual-assistant-customer-support-1770001",
  title: "Virtual Assistant, Customer Support (Shopify store)",
  company: null,
  location: "Remote",
  description: "We're a US home goods brand looking for a full-time virtual assistant to handle customer emails and chats...".repeat(2),
  meta: { "type of work": "Full Time", "wage / salary": "US$500 to $700 per month", "hours per week": "40" },
};
const jobPost = {
  id: "j1", site: "onlinejobs", url: pageJob.url, title: pageJob.title, company: "Hearth & Home Goods", location: "Remote", meta: pageJob.meta,
  requirements: ["2+ years of customer support experience", "Zendesk or Gorgias", "Excellent written English", "Shopify order management", "Available US Eastern hours"],
  niceToHave: ["Canva for simple graphics", "Experience with returns and refunds"],
};
const analysis = {
  id: "a1", jobPostId: "j1", resumeId: "r1", score: 74, createdAt: "2026-12-05T00:00:00Z",
  met: [
    { requirement: "2+ years of customer support experience", kind: "required", partial: false, source: "exp-1", evidence: "Handled 60+ chat and email tickets a day for a US telecom account" },
    { requirement: "Zendesk or Gorgias", kind: "required", partial: false, source: "skills", evidence: "Zendesk" },
    { requirement: "Excellent written English", kind: "required", partial: false, source: "exp-1", evidence: "Kept a 94% customer satisfaction score for 18 months" },
    { requirement: "Shopify order management", kind: "required", partial: true, source: "exp-2", evidence: "Processed 300+ orders a month on Shopee" },
    { requirement: "Canva for simple graphics", kind: "nice", partial: false, source: "skills", evidence: "Canva" },
  ],
  gaps: [
    { requirement: "Shopify order management", kind: "required", tip: "Mention your Shopee order processing and say you're ready to learn Shopify's admin quickly." },
    { requirement: "Available US Eastern hours", kind: "required", tip: "Your resume doesn't say. If you can work those hours, say so plainly in the letter." },
    { requirement: "Experience with returns and refunds", kind: "nice", tip: "Leave this out unless you've handled returns; don't claim it." },
  ],
};
const draft = {
  id: "d1", analysisId: "a1", tone: "professional", version: 1, createdAt: "2026-12-05T00:00:00Z", warning: null,
  sourcesUsed: ["exp-1", "exp-2", "skills"],
  highlights: [
    { text: "60+ chat and email tickets a day", source: "exp-1" },
    { text: "94% customer satisfaction score", source: "exp-1" },
    { text: "300+ orders a month", source: "exp-2" },
    { text: "Zendesk", source: "skills" },
  ],
  text: `Dear Hiring Manager,

For the past four years I've handled 60+ chat and email tickets a day for a US telecom account at Concentrix, and kept a 94% customer satisfaction score for 18 months. I'd like to bring that same care to Hearth & Home Goods' customers.

I work in Zendesk every day, so your support inbox will feel familiar from day one. Before Concentrix, I helped a small Shopee shop answer buyer chats and process 300+ orders a month, so I know how much a quick, friendly reply matters to an online store. I haven't used Shopify's admin yet, but I learned Shopee Seller Center on the job and I'm ready to do the same here.

I'm available to work US Eastern hours full time. I'd be glad to talk about how I can help your customers feel looked after.

Sincerely,
Maria Santos`,
};
const usage = { matchChecksLeft: 7, draftsLeft: 4, resetsAt: "2026-12-31T16:00:00Z" };
const limits = { resumeVersions: 1, matchChecks: 10, drafts: 5, aiActions: null, tones: ["professional"] };

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });

window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const method = init?.method ?? "GET";
  if (url.endsWith("/api/me")) return json({ user, limits, usage });
  if (url.endsWith("/api/resumes") && method === "GET")
    return json({ resumes: state === "upload" || state === "parsing" ? [] : [resume], limits: { resumeVersions: 1 } });
  if (url.endsWith("/api/resumes") && method === "POST") return new Promise<Response>(() => {});
  if (url.includes("/api/auth/email/poll")) return json({ status: "pending" });
  if (url.includes("/api/resumes/") && method === "PATCH") return json({ resume: { ...resume, reviewed: true } });
  if (url.endsWith("/api/jobs")) return json({ job: jobPost });
  if (url.endsWith("/api/analyses")) return json({ analysis, usage, cached: false });
  if (url.endsWith("/api/drafts")) return state === "drafting" ? new Promise<Response>(() => {}) : json({ draft, usage: { ...usage, draftsLeft: 3 } });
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

// Drive the flow forward for match/draft states.
async function clickWhenReady(name: RegExp) {
  for (let i = 0; i < 50; i++) {
    const b = [...document.querySelectorAll("button")].find((x) => name.test(x.textContent ?? ""));
    if (b) return b.click();
    await new Promise((r) => setTimeout(r, 100));
  }
}
if (state === "match" || state === "draft" || state === "drafting") {
  void (async () => {
    await clickWhenReady(/Check my fit/);
    if (state !== "match") await clickWhenReady(/Write my cover letter/);
  })();
}
