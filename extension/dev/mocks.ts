// Dev-only preview: fakes chrome.* and the backend so screens render in a normal tab.
// Billing states: pro | pastdue | passending | expired (add &settings to open Settings).
// Open /dev/preview.html?state=signin|pending|upload|parsing|review|ats|home|settings|empty|job|match|draft|nojob
//   |tracker|trackerempty|trackerfull|application|upgrade|outofchecks|copied
// Milestone 5: versions | picker | tweaks | tweaksfree; add &site=jobstreet|linkedin to change the page job.
// Milestone 6: streaming (a letter half-written) | polishing (the letter fixed in the background, then swapped in).
// Calendar and reminders: reminders (tracker with follow-ups due) | calendar | appdates (a job's dates)
//   | interviewask (moving a job to Interview) | duplicate (home warns about a similar application)
//   | duplicatematch (the same warning on the match screen) | samecompany (milder note: same company, other role)
// sentprompt ("Did you apply?" on Home) | scam (home warns about a scam post) | scammatch (on the match screen)
//   | scammild (only a medium sign) | copied now offers "Mark as applied"
// Getting noticed: apply (match with the post's instructions and questions) | answers (answers written)
//   | draftapply (the letter with "Before you send it") | followup (a job due a follow-up, message written on click)
//   | prep (Pro: a job at Interview with prep ready) | prepfree (the same job on Free)
import type { Resume, User } from "../src/lib/types";

const state = new URLSearchParams(location.search).get("state") ?? "home";
const site = new URLSearchParams(location.search).get("site") ?? "onlinejobs";
const proStates = ["pro", "versions", "picker", "tweaks", "prep"];
const applyStates = ["apply", "answers", "draftapply"];
const store: Record<string, unknown> = state === "signin" ? {} : { sessionToken: "dev" };
if (state === "pending") {
  delete store.sessionToken;
  store.pendingEmailLogin = { requestId: "x".repeat(30), email: "maria.santos@gmail.com", expiresAt: Date.now() + 9e5 };
}

(globalThis as unknown as { chrome: unknown }).chrome = {
  storage: {
    local: {
      get: async (k: string | null) => (k === null ? { ...store } : { [k]: store[k] }),
      set: async (o: Record<string, unknown>) => Object.assign(store, o),
      remove: async (k: string | string[]) => [k].flat().forEach((key) => delete store[key]),
    },
  },
  runtime: { getManifest: () => ({ version: "0.9.0" }) },
  tabs: {
    query: async () => [state === "nojob" ? { id: 1, url: undefined } : { id: 1, url: pageJob.url }],
    sendMessage: async () => (state === "nojob" ? undefined : { job: pageJob }),
    onActivated: { addListener() {}, removeListener() {} },
    onUpdated: { addListener() {}, removeListener() {} },
    create: async () => ({}),
  },
  identity: {
    getAuthToken: async () => ({ token: "g" }),
    removeCachedAuthToken: async () => {},
    clearAllCachedAuthTokens: async () => {},
  },
};

const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();
const user: User = { id: "1", email: "maria.santos@gmail.com", name: "Maria Santos", plan: "free", planStatus: "active", planExpiresAt: null, graceEndsAt: null, renews: false, paid: false, letterRules: "Say I can start within 2 weeks.\nKeep it under 220 words." };
if (proStates.includes(state)) Object.assign(user, { plan: "pro_monthly", planExpiresAt: inDays(24), renews: true, paid: true });
if (state === "pastdue") Object.assign(user, { plan: "pro_monthly", planStatus: "past_due", planExpiresAt: inDays(-1), graceEndsAt: inDays(2), renews: true, paid: true });
if (state === "passending") Object.assign(user, { plan: "pass", planExpiresAt: inDays(2), paid: true });
if (state === "expired") Object.assign(user, { planStatus: "expired" });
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
const resumes: Resume[] = [resume];
if (["versions", "picker"].includes(state)) {
  resume.label = "Customer support";
  resumes.push(
    { ...resume, id: "r2", label: "Admin and VA", fileName: "Maria_Santos_VA.pdf", isDefault: false, createdAt: "2026-12-04T00:00:00Z" },
    { ...resume, id: "r3", label: "Bookkeeping", fileName: "Maria_Santos_Bookkeeping.pdf", isDefault: false, reviewed: false, createdAt: "2026-12-03T00:00:00Z" },
  );
}
if (state === "ats") {
  resume.reviewed = false;
  resume.ats = {
    friendly: false,
    issues: [
      { problem: "Your skills and contact details are in a side column.", fix: "Use one column: put contact details under your name and skills in their own section." },
      { problem: "Your skill levels are shown as bars, not words.", fix: "List the skills as words, e.g. \"Zendesk, Google Sheets, Canva\"." },
      { problem: "Some jobs have no dates.", fix: "Add start and end dates to every job, e.g. \"Mar 2022 – Present\"." },
    ],
  };
}
if (state === "empty") resume.parsed = { ...resume.parsed, skills: [], experience: [], projects: [], education: [] };

const pageJobs = {
  jobstreet: {
    site: "jobstreet",
    url: "https://ph.jobstreet.com/job/88123456",
    title: "Customer Service Representative (Work from Home)",
    company: "Rhino Squad",
    location: "Central Luzon (Remote)",
    description: "Answer customer emails and chats for an Australian retail client, using Zendesk...".repeat(3),
    meta: { "work type": "Full time", classification: "Call Centre & Customer Service", salary: "₱25,000 – ₱30,000 per month" },
  },
  linkedin: {
    site: "linkedin",
    url: "https://www.linkedin.com/jobs/view/4012345678",
    title: "Executive Virtual Assistant",
    company: "Northwind Partners",
    location: "Philippines (Remote)",
    description: "We're hiring an executive virtual assistant to manage calendars, inboxes and travel...".repeat(3),
    meta: {},
  },
};
const scamText = {
  scam: "Hiring home-based data encoders! No experience needed, earn up to ₱3,000 per day. A one-time registration fee of ₱450 is needed to activate your account. Interested? Message our HR on Telegram @hr_jessa for the interview.",
  scammild: "Earn up to ₱2,500 per day! No experience needed, students and moms welcome. Send your resume and we'll contact you.",
}[state.replace("match", "") as "scam" | "scammild"];
const pageJob = pageJobs[site as keyof typeof pageJobs] ?? {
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
  applySteps: applyStates.includes(state)
    ? [
        { kind: "start_with", action: "Start your message with the words Blue Ocean", quote: "Start your application with the words \"Blue Ocean\" so we know you read this far.", text: "Blue Ocean", inLetter: true },
        { kind: "subject_line", action: "Use the subject line VA Application - Your Name", quote: "Email us with the subject line: VA Application - Your Name", text: "VA Application - Your Name", inLetter: false },
        { kind: "attach", action: "Attach a screenshot of your internet speed test", quote: "Include a screenshot of your internet speed test (speedtest.net).", text: null, inLetter: false },
        { kind: "video", action: "Send a 1-minute Loom video introducing yourself", quote: "Applications without a short Loom intro (1 minute is fine) won't be reviewed.", text: null, inLetter: false },
      ]
    : [],
  questions: applyStates.includes(state)
    ? ["How many years of customer support experience do you have?", "What is your expected monthly salary in USD?", "Are you available to work 9 AM to 5 PM US Eastern time?"]
    : [],
};
const answers = [
  { id: "q1", fromPost: true, question: "How many years of customer support experience do you have?", sources: ["exp-1", "exp-2"], needsYou: null, answer: "Over four years. I've been a customer service representative at Concentrix since March 2022, handling 60+ chat and email tickets a day for a US telecom account. Before that I answered buyer chats and processed 300+ orders a month for an online shop." },
  { id: "q2", fromPost: true, question: "What is your expected monthly salary in USD?", sources: [], needsYou: "Add the monthly rate you're asking for.", answer: "I'm looking for [your monthly rate] per month for full-time hours. I'm open to talking about it once I know more about the role." },
  { id: "q3", fromPost: true, question: "Are you available to work 9 AM to 5 PM US Eastern time?", sources: ["exp-1"], needsYou: "Say yes only if you can. Change it if not.", answer: "Yes. I already support a US account at Concentrix, so I'm used to working US hours from Manila." },
];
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
const tweaks = [
  { id: "t1", kind: "reword", source: "exp-2", before: "Answered buyer chats and processed 300+ orders a month", after: "Answered buyer chats and processed 300+ online store orders a month, including order changes and delivery questions", why: "They want Shopify order management. This puts your order work up front.", applied: false },
  { id: "t2", kind: "add_skill", source: "skills", before: "", after: "Order management", why: "Your Shopee work shows it. Listing it helps your resume match their words.", applied: true },
  { id: "t3", kind: "summary", source: "summary", before: "Customer support specialist with 4 years in BPO, moving into remote virtual assistant work.", after: "Customer support specialist with 4 years of chat and email support, including online store orders, moving into remote work.", why: "Leads with the two things this job asks for most.", applied: false },
];
const draft = {
  id: "d1", analysisId: "a1", tone: "professional", version: 1, createdAt: "2026-12-05T00:00:00Z", warning: null,
  review: (state === "reviewclean"
    ? [{ id: "n1", kind: "missing", severity: "should", quote: null, note: "They ask for order management. Your Shopee work shows it: say you processed 300+ orders a month.", fixed: false }]
    : [
        { id: "n1", kind: "undercut", severity: "must", quote: "I haven't used Shopify's admin yet, but I learned Shopee Seller Center on the job and I'm ready to do the same here.", note: "Keep the gap to one plain sentence. Cut \"I'm ready to do the same here\": it asks them to take your word for it.", fixed: false },
        { id: "n2", kind: "close", severity: "must", quote: "I'd be glad to talk about how I can help your customers feel looked after.", note: "End with a specific next step, such as a short call to walk through how you handle a busy ticket queue.", fixed: false },
        { id: "n3", kind: "filler", severity: "should", quote: "I'd like to bring that same care to Hearth & Home Goods' customers.", note: "Cut this: it says what the facts before it already show.", fixed: false },
      ]) as { id: string; kind: string; severity: string; quote: string | null; note: string; fixed: boolean }[],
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
if (applyStates.includes(state)) draft.text = `Blue Ocean\n\n${draft.text}`;
const appMessages: Record<"follow_up" | "thank_you", { subject: string; text: string; createdAt: string } | null> = { follow_up: null, thank_you: null };
const mockMessages = {
  follow_up: {
    subject: "Following up: Shopee and Lazada Store Assistant application",
    createdAt: new Date().toISOString(),
    text: `Dear Hiring Manager,

I applied for the Shopee and Lazada Store Assistant role about two weeks ago and wanted to ask whether there's any update.

I've processed 300+ orders a month for an online shop and answered its buyer chats, so the day-to-day of a busy store is familiar to me. If it would help, I'm happy to send anything else you need.

Thank you,
Maria Santos`,
  },
  thank_you: {
    subject: "Thank you: Executive Assistant interview",
    createdAt: new Date().toISOString(),
    text: `Hi Sarah,

Thank you for your time today and for walking me through the Executive Assistant role.

Keeping a calendar and inbox in order for a busy broker sounds a lot like the 60+ tickets a day I handle at Concentrix: fast replies, nothing dropped. I'd like to move forward, and I'm glad to send anything that would help.

Best regards,
Maria Santos`,
  },
};
const mockPrep = {
  createdAt: new Date().toISOString(),
  questions: [
    { question: "Tell me about yourself.", why: "They want a short story that ends with why you fit this job.", sources: ["exp-1", "exp-2"], check: null, answer: "I've spent the last four years in customer support. At Concentrix I handle 60+ chat and email tickets a day for a US telecom account and have kept a 94% satisfaction score for 18 months. Before that I ran buyer chats and orders for a small online shop. I'm moving into assistant work because the part I'm best at is keeping many small things on track for someone." },
    { question: "How do you keep track of many tasks and requests at once?", why: "An executive assistant juggles calendar, inbox and errands. They want a system, not a promise.", sources: ["exp-1"], check: null, answer: "At Concentrix I work a queue of 60+ tickets a day, so I sort by urgency first, reply to quick ones at once, and keep notes on anything waiting on someone else. Nothing sits without a next step." },
    { question: "Tell me about a time you handled an upset customer or client.", why: "They're checking how you stay calm and fix the problem.", sources: ["exp-1"], check: null, answer: "On the telecom account, customers often write in angry about bills. I start by saying what I'll do and by when, then do it. That's a big part of how I've kept a 94% satisfaction score." },
    { question: "Why do you want this role?", why: "They want to hear you understand the job, not just want a job.", sources: ["exp-2"], check: null, answer: "I like being the person who keeps things running in the background. Helping a small shop handle 300+ orders a month showed me I'm good at it, and supporting one busy broker is the same work with more trust." },
  ],
  gaps: [{ gap: "Experience with real estate CRMs", answer: "I haven't used a real estate CRM yet. I use Zendesk every day, which works the same way: records, follow-ups and notes. I'd go through your CRM's training videos in my first week." }],
  toAsk: [
    "What does a good first month look like for the person in this role?",
    "Which part of your week would you most like to hand off first?",
    "How do you like to get updates: one summary a day, or as things happen?",
  ],
};
const usage = user.paid
  ? { matchChecksLeft: null, draftsLeft: null, resetsAt: "2026-12-31T16:00:00Z" }
  : { matchChecksLeft: state === "outofchecks" ? 0 : 7, draftsLeft: 4, resetsAt: "2026-12-31T16:00:00Z" };
const limits = user.paid
  ? { resumeVersions: 5, matchChecks: null, drafts: null, aiActions: 300, tones: ["professional", "friendly", "concise"], trackerEntries: null }
  : { resumeVersions: 1, matchChecks: 10, drafts: 5, aiActions: null, tones: ["professional"], trackerEntries: 25 };

const job = (id: string, title: string, company: string | null, site = "onlinejobs") => ({
  id, site, url: site === "pasted" ? null : `https://www.onlinejobs.ph/jobseekers/job/${id}`, title, company, location: "Remote",
});
// Dates relative to today, so reminders and the calendar look right whenever the preview opens.
const DAY_MS = 86_400_000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY_MS).toISOString();
/** A Manila date n days from today at "HH:MM" (or 9 AM for all-day). */
const manilaAt = (n: number, hhmm = "09:00") => {
  const d = new Date(Date.now() + 8 * 3_600_000 + n * DAY_MS).toISOString().slice(0, 10);
  return new Date(`${d}T${hhmm}:00+08:00`).toISOString();
};
type Ev = { id: string; kind: "interview" | "assessment" | "follow_up" | "other"; at: string; allDay: boolean; note: string };
type MockApp = {
  id: string; status: string; notes: string; appliedAt: string | null; createdAt: string; updatedAt: string;
  events: Ev[]; followUpAt: string | null; followedUpAt: string | null; confirmAt: string | null; job: ReturnType<typeof job>;
};
const app = (a: Partial<MockApp> & Pick<MockApp, "id" | "status" | "job">): MockApp => ({
  notes: "", appliedAt: null, createdAt: daysAgo(1), updatedAt: daysAgo(1), events: [], followUpAt: null, followedUpAt: null, confirmAt: null, ...a,
});
if (scamText) Object.assign(pageJob, { title: "Home-Based Data Encoder (No Experience)", description: scamText.repeat(2) });

const applications: MockApp[] = state === "trackerempty" ? [] : [
  app({ id: "ap1", status: "drafted", createdAt: daysAgo(0), confirmAt: state === "sentprompt" ? daysAgo(0.2) : null, job: job("j1", pageJob.title, "Hearth & Home Goods") }),
  ...(state === "sentprompt"
    ? [app({ id: "ap9", status: "drafted", createdAt: daysAgo(2), updatedAt: daysAgo(2), confirmAt: daysAgo(1), job: job("j9", "Social Media Assistant (Part-time)", "Kape Kultura") })]
    : []),
  app({
    id: "ap2", status: "interview", appliedAt: daysAgo(8), createdAt: daysAgo(9), updatedAt: daysAgo(2),
    notes: "Prepare a Zendesk macros example.",
    events: [
      { id: "ev1", kind: "interview", at: manilaAt(1, "21:00"), allDay: false, note: "Video call with Sarah (ops lead). Zoom link is in the email." },
      { id: "ev0", kind: "assessment", at: manilaAt(-3, "10:00"), allDay: false, note: "Typing test, 45 wpm needed" },
    ],
    job: job("j2", "Executive Assistant to a Real Estate Broker (Part-time, Flexible Hours)", "Coastline Realty Group"),
  }),
  app({ id: "ap3", status: "applied", appliedAt: daysAgo(16), createdAt: daysAgo(17), updatedAt: daysAgo(16), followUpAt: daysAgo(2), job: job("j3", "Shopee and Lazada Store Assistant", null, "pasted") }),
  app({ id: "ap6", status: "applied", appliedAt: daysAgo(21), createdAt: daysAgo(21), updatedAt: daysAgo(15), followedUpAt: daysAgo(15), followUpAt: daysAgo(1), job: job("j6", "Customer Support Virtual Assistant", "Brightline Retail") }),
  app({ id: "ap7", status: "applied", appliedAt: daysAgo(4), createdAt: daysAgo(4), updatedAt: daysAgo(4), followUpAt: manilaAt(10), job: job("j7", "Chat Support Agent (Night Shift)", "Northwind Contact Center") }),
  app({ id: "ap4", status: "rejected", appliedAt: daysAgo(15), createdAt: daysAgo(16), updatedAt: daysAgo(5), job: job("j4", "Customer Support Specialist", "Brightdesk") }),
  app({
    id: "ap5", status: "offer", appliedAt: daysAgo(25), createdAt: daysAgo(26), updatedAt: daysAgo(1),
    events: [{ id: "ev2", kind: "other", at: manilaAt(4), allDay: true, note: "Sign the contract and send a valid ID" }],
    job: job("j5", "Data Entry and Bookkeeping VA", "Ledgerly"),
  }),
];
if (state === "trackerfull") for (let i = 8; i <= 25; i++) applications.push({ ...applications[5], id: `ap${i}`, events: [], job: job(`j${i}`, `Virtual Assistant role ${i}`, "Sample Co") });

/** What the similar-application check finds, per preview state. */
const similar =
  state === "duplicate" || state === "duplicatematch"
    ? [
        { applicationId: "ap6", kind: "same_role", title: "Customer Support Virtual Assistant", company: "Brightline Retail", status: "applied", appliedAt: daysAgo(21), createdAt: daysAgo(21) },
        { applicationId: "ap4", kind: "similar_post", title: "Customer Support Specialist", company: "Brightdesk", status: "rejected", appliedAt: daysAgo(15), createdAt: daysAgo(16) },
      ]
    : state === "samecompany"
      ? [{ applicationId: "ap5", kind: "same_company", title: "Data Entry and Bookkeeping VA", company: "Ledgerly", status: "offer", appliedAt: daysAgo(25), createdAt: daysAgo(26) }]
      : [];

// &store: Chrome Web Store screenshots. Real employers and marketplaces become fictional ones,
// so the images don't suggest any company endorses FitLetter.
if (new URLSearchParams(location.search).has("store")) {
  const swaps: [RegExp, string][] = [
    [/Concentrix/g, "Northwind Contact Center"],
    [/SM Department Store/g, "Fairview Department Store"],
    [/Polytechnic University of the Philippines/g, "Manila Business College"],
    [/Lola Nena's Kakanin \(Shopee\)/g, "Lola Nena's Kakanin"],
    [/Shopee Seller Center/g, "Seller Center"],
    [/Shopee and Lazada/g, "Online"],
    [/on Shopee/g, "online"],
    [/a small Shopee shop/g, "a small online shop"],
    [/Shopee/g, "online shop"],
    [/Rhino Squad/g, "Brightline Retail"],
  ];
  const scrub = <T extends object>(o: T) =>
    Object.assign(o, JSON.parse(swaps.reduce((s, [re, to]) => s.replace(re, to), JSON.stringify(o))));
  [resume, ...resumes.slice(1), pageJob, analysis, draft, ...applications, ...tweaks].forEach(scrub);
}

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });

window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const method = init?.method ?? "GET";
  if (url.endsWith("/api/me") && method === "PATCH") {
    user.letterRules = (JSON.parse(String(init?.body)) as { letterRules: string }).letterRules.split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
    return json({ user });
  }
  if (url.endsWith("/api/me")) return json({ user, limits, usage, contactEmail: "hello@fitletter.example" });
  if (url.endsWith("/api/account/export"))
    return new Response(JSON.stringify({ account: { email: user.email }, resumes }, null, 2), {
      headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="fitletter-data-2026-12-05.json"' },
    });
  if (url.endsWith("/api/resumes") && method === "GET")
    return json({ resumes: state === "upload" || state === "parsing" ? [] : resumes, limits });
  if (url.endsWith("/api/resumes") && method === "POST") return new Promise<Response>(() => {});
  if (url.includes("/api/auth/email/poll")) return json({ status: "pending" });
  if (url.includes("/api/resumes/") && method === "PATCH") {
    const r = resumes.find((x) => url.endsWith(x.id)) ?? resume;
    const body = JSON.parse(String(init?.body));
    if (body.isDefault) resumes.forEach((x) => (x.isDefault = false));
    Object.assign(r, body, body.parsed ? { reviewed: true } : {});
    return json({ resume: r });
  }
  if (url.includes("/api/resumes/") && method === "DELETE") {
    resumes.splice(resumes.findIndex((x) => url.endsWith(x.id)), 1);
    if (!resumes.some((x) => x.isDefault) && resumes[0]) resumes[0].isDefault = true;
    return json({ ok: true });
  }
  if (url.includes("/answers")) {
    await new Promise((r) => setTimeout(r, 700));
    if (method === "DELETE") return json({ analysis: { ...analysis, answers: answers.filter((a) => !url.endsWith(a.id)) } });
    const body = JSON.parse(String(init?.body ?? "{}")) as { question?: string };
    const extra = body.question ? [{ id: "q9", fromPost: false, question: body.question, sources: ["exp-1"], needsYou: null, answer: "At Concentrix I keep a 94% customer satisfaction score by answering each customer the way I'd want to be answered: fast, clear and kind." }] : [];
    return json({ analysis: { ...analysis, answers: [...answers, ...extra] } }, 201);
  }
  if (url.endsWith("/message") && method === "POST") {
    await new Promise((r) => setTimeout(r, 900));
    const { kind } = JSON.parse(String(init?.body)) as { kind: "follow_up" | "thank_you" };
    return json({ messages: { ...appMessages, [kind]: mockMessages[kind] } }, 201);
  }
  if (url.endsWith("/prep") && method === "POST") {
    await new Promise((r) => setTimeout(r, 900));
    return json({ prep: mockPrep }, 201);
  }
  if (url.endsWith("/tweaks") && method === "POST")
    return new Promise<Response>((r) => setTimeout(() => r(json({ analysis: { ...analysis, tweaks } })), 600));
  if (url.includes("/tweaks/")) return json({ ok: true });
  if (url.endsWith("/api/jobs")) return json({ job: jobPost });
  if (url.endsWith("/api/analyses") && state === "outofchecks") return json({ error: { code: "limit_reached", message: "out" } }, 403);
  if (url.endsWith("/api/analyses")) {
    const { resumeId } = JSON.parse(String(init?.body ?? "{}"));
    return json({ analysis: { ...analysis, resumeId: resumeId ?? "r1", tweaks: state === "tweaks" ? tweaks : null, answers: state === "answers" ? answers : null }, usage, cached: false });
  }
  if (url.endsWith("/api/applications/similar")) return json({ similar });
  if (url.includes("/events/") && method === "DELETE") {
    const a = applications.find((x) => url.includes(`/${x.id}/`))!;
    a.events = a.events.filter((e) => !url.endsWith(e.id));
    return json({ application: a });
  }
  if (url.endsWith("/events") && method === "POST") {
    const a = applications.find((x) => url.includes(`/${x.id}/`))!;
    a.events = [...a.events, { id: `ev${Date.now()}`, ...JSON.parse(String(init?.body)) }].sort((x, y) => x.at.localeCompare(y.at));
    return json({ application: a }, 201);
  }
  if (url.endsWith("/api/applications") && method === "GET") return json({ applications, limit: 25 });
  if (url.endsWith("/api/applications") && method === "POST")
    return state === "trackerfull" ? json({ error: { code: "tracker_full", message: "full" } }, 403) : json({ application: applications[0], created: true }, 201);
  if (url.includes("/api/applications/") && method === "GET")
    return json({ application: applications.find((a) => url.endsWith(a.id)), letterText: draft.text, messages: appMessages, prep: state === "prep" ? mockPrep : null });
  if (url.includes("/api/applications/") && method === "PATCH") {
    const a = applications.find((x) => url.endsWith(x.id))!;
    const { followedUp, ...patch } = JSON.parse(String(init?.body));
    Object.assign(a, patch, { updatedAt: new Date().toISOString() });
    if (followedUp) Object.assign(a, { followedUpAt: new Date().toISOString(), followUpAt: manilaAt(14) });
    if (a.status !== "drafted" && !a.appliedAt) Object.assign(a, { appliedAt: new Date().toISOString(), followUpAt: a.followUpAt ?? manilaAt(14) });
    return json({ application: a });
  }
  if (url.endsWith("/api/billing/checkout"))
    return json({ error: { code: "billing_unavailable", message: "Upgrades aren't open yet. Your free uses come back on the 1st of each month." } }, 503);
  if (url.endsWith("/api/drafts") && state === "streaming") {
    // Streams half the letter word by word, then holds, so the writing state can be seen.
    const words = draft.text.slice(0, Math.floor(draft.text.length / 2)).split(/(?<=\s)/);
    const enc = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      async start(c) {
        for (const w of words) {
          c.enqueue(enc.encode(JSON.stringify({ type: "text", text: w }) + "\n"));
          await new Promise((r) => setTimeout(r, 15));
        }
      },
    });
    return new Response(body, { headers: { "content-type": "application/x-ndjson" } });
  }
  if (/\/api\/drafts\/[^/]+\/humanize$/.test(url)) {
    await new Promise((r) => setTimeout(r, 900));
    const body = JSON.parse(String(init?.body ?? "{}")) as { mode: string; text: string };
    draft.text = body.text.replace(/\bMoreover, |\bFurthermore, /g, "").replace(/\butilized?\b/g, "used");
    if (body.mode === "shorter") draft.text = draft.text.split("\n\n").filter((_, i, all) => i !== all.length - 3).join("\n\n");
    return json({ draft: { ...draft, review: null }, editsLeft: 7 });
  }
  if (url.endsWith("/api/drafts") && state === "polishing") {
    // Writes the letter, holds on "Polishing" for 3 s, then swaps in a fixed version.
    const enc = new TextEncoder();
    const line = (ev: object) => enc.encode(JSON.stringify(ev) + "\n");
    const body = new ReadableStream<Uint8Array>({
      async start(c) {
        c.enqueue(line({ type: "text", text: draft.text }));
        c.enqueue(line({ type: "done", draft, usage: { ...usage, draftsLeft: 3 } }));
        await new Promise((r) => setTimeout(r, 3000));
        const polished = { ...draft, text: draft.text.replace(/\bMoreover, |\bFurthermore, /g, "").replace(/\butilized?\b/g, "used") };
        c.enqueue(line({ type: "polished", draftId: draft.id, draft: polished }));
        c.close();
      },
    });
    return new Response(body, { headers: { "content-type": "application/x-ndjson" } });
  }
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
if (["match", "draft", "reviewclean", "drafting", "streaming", "polishing", "copied", "outofchecks", "trackerfull", "tweaks", "tweaksfree"].includes(state)) {
  void (async () => {
    await clickWhenReady(/Check my fit/);
    if (["match", "outofchecks", "tweaks", "tweaksfree"].includes(state)) return;
    await clickWhenReady(/Write my cover letter/);
    if (state === "copied" || state === "trackerfull") {
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => {} } });
      for (let i = 0; i < 50; i++) {
        const b = [...document.querySelectorAll("button")].find((x) => /Copy letter/.test(x.textContent ?? ""));
        if (b && !b.disabled) {
          b.click();
          break;
        }
        await new Promise((r) => setTimeout(r, 100));
      }
    }
  })();
}
async function clickLabel(label: string) {
  for (let i = 0; i < 50; i++) {
    const b = document.querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]`);
    if (b) return b.click();
    await new Promise((r) => setTimeout(r, 100));
  }
}
if (["tracker", "trackerempty", "application", "reminders", "calendar", "appdates", "interviewask"].includes(state)) {
  void (async () => {
    await clickLabel("Your applications");
    if (state === "application" || state === "appdates") await clickWhenReady(/^Executive Assistant/);
    if (state === "calendar") await clickWhenReady(/^Calendar$/);
    if (state === "interviewask") {
      await clickWhenReady(/^Chat Support Agent/);
      await new Promise((r) => setTimeout(r, 400));
      await clickWhenReady(/^Interview$/);
    }
  })();
}
if (["duplicatematch", "samecompany", "scammatch"].includes(state)) void clickWhenReady(/Check my fit/);
if (state === "versions") void clickWhenReady(/^Versions$/);
if (["apply", "answers", "draftapply"].includes(state)) {
  void (async () => {
    await clickWhenReady(/Check my fit/);
    if (state === "draftapply") await clickWhenReady(/Write my cover letter/);
  })();
}
if (["followup", "prep", "prepfree"].includes(state)) {
  void (async () => {
    await clickLabel("Your applications");
    await clickWhenReady(state === "followup" ? /^Shopee and Lazada/ : /^Executive Assistant/);
  })();
}
if (state === "upgrade") void clickLabel("Free plan. See Pro plans");
if (["pro", "pastdue", "passending", "expired"].includes(state) && new URLSearchParams(location.search).has("settings")) void clickLabel("Settings");
