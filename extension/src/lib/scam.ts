/**
 * Job-scam warning signs in a post. Fake postings are common on job boards in
 * the Philippines: fees to get hired, "chat with HR on Telegram", requests for
 * GCash PINs or bank logins, money passing through the applicant's account, and
 * task or investment schemes dressed up as jobs.
 *
 * Plain rules run in the panel: instant, free, and nothing leaves the computer.
 * A match is a reason to be careful, never proof: the panel says "signs of",
 * quotes the words it found, and never blocks the user.
 */

export type ScamSeverity = "high" | "medium";

export interface ScamFlag {
  id: string;
  severity: ScamSeverity;
  /** Short name of the warning sign. */
  title: string;
  /** Why it matters, in one sentence. */
  why: string;
  /** The words in the post that matched, trimmed to a short quote. */
  quote: string;
}

interface Rule {
  id: string;
  severity: ScamSeverity;
  title: string;
  why: string;
  patterns: RegExp[];
}

const FEE = "(?:registration|processing|application|training|membership|placement|medical|orientation|uniform|starter|activation|reservation|id)";
const CHAT = "(?:telegram|whats\\s?app|viber|signal|we\\s?chat|kakao\\s?talk|line app)";

const RULES: Rule[] = [
  {
    id: "fee",
    severity: "high",
    title: "Asks you to pay to get the job",
    why: "Real employers pay you. They don't charge fees for applying, training, kits or IDs.",
    patterns: [
      new RegExp(`\\b${FEE}\\s+(?:fee|charge|payment|deposit)s?\\b`, "i"),
      /\b(?:pay|send|deposit|remit)\s+(?:a|the|an)?\s*(?:small|one[- ]time|minimal|refundable)?\s*(?:fee|deposit|amount|payment)\b/i,
      /\brefundable\s+(?:fee|deposit)\b/i,
      /\b(?:buy|purchase)\s+(?:a|the|our)?\s*(?:starter\s+)?(?:kit|package|membership|slot)\b/i,
    ],
  },
  {
    id: "chat",
    severity: "high",
    title: "Moves the conversation to a chat app",
    why: "Scammers ask you to leave the job site so it can't protect you or remove them. Real hiring stays on the site or uses a company email.",
    patterns: [
      new RegExp(`\\b(?:message|contact|add|chat(?:\\s+with)?|reach|text|dm|apply|interview(?:ed)?|talk(?:\\s+to)?)\\s+(?:us|me|our\\s+\\w+|the\\s+\\w+|hr|recruiter)?\\s*(?:on|via|through|thru|at|using|in)\\s+${CHAT}\\b`, "i"),
      new RegExp(`\\b${CHAT}\\s*(?:id|number|no\\.?|username|handle)?\\s*[:：]\\s*[@+\\d]`, "i"),
      /\bt\.me\/\w+/i,
      /\bwa\.me\/\d+/i,
    ],
  },
  {
    id: "secrets",
    severity: "high",
    title: "Asks for passwords, PINs or bank logins",
    why: "No employer needs your OTP, PIN, password or online banking login. Anyone with them can empty your account.",
    patterns: [
      /\b(?:send|give|provide|share|submit)\b[^.\n]{0,40}\b(?:otp|one[- ]time\s+(?:pin|password|code)|m?pin|password|log-?in\s+details|online\s+banking|card\s+(?:number|details)|cvv)\b/i,
      /\bgcash\s+(?:m?pin|otp|log-?in|password)\b/i,
    ],
  },
  {
    id: "money",
    severity: "high",
    title: "Money would pass through your own account",
    why: "Receiving and forwarding payments, or reshipping parcels, can make you part of fraud or money laundering.",
    patterns: [
      /\b(?:receive|accept|process|handle)\s+(?:the\s+)?(?:payments?|funds|money|transfers?)\s+(?:in|into|to|through|using|via)\s+your\s+(?:own|personal)?\s*(?:bank|gcash|maya|paymaya|e-?wallet|account)/i,
      /\b(?:transfer|forward|send)\s+(?:the\s+)?(?:funds|money|payments?)\s+(?:to|on\s+to)\s+(?:our|the|a)\s+(?:client|company|partner)/i,
      /\b(?:re-?ship(?:ping)?|re-?packag(?:e|ing))\s+(?:packages?|parcels?|items?|products?)/i,
      /\b(?:open|use|lend|rent)\s+(?:a\s+|your\s+)?(?:bank|gcash|maya|e-?wallet)\s+account\s+(?:for|under)\b/i,
    ],
  },
  {
    id: "tasks",
    severity: "high",
    title: "Pays for tasks, clicks or investments",
    why: "\"Like, rate or review for commission\" and \"invest to unlock tasks\" are known scams. They pay small amounts first, then ask you to deposit.",
    patterns: [
      /\b(?:like|rate|review|follow|subscribe|boost|click)\w*\s+(?:videos?|products?|posts?|hotels?|apps?|pages?|channels?|orders?)\b[^.\n]{0,50}\b(?:commission|earn|paid|income|per\s+task)\b/i,
      /\b(?:commission|earn|income)\b[^.\n]{0,30}\b(?:per\s+task|completing\s+tasks|simple\s+tasks|each\s+task)\b/i,
      /\b(?:invest|investment|deposit|top[- ]?up|recharge)\b[^.\n]{0,40}\b(?:crypto|usdt|bitcoin|btc|forex|trading|tasks?|returns?|profit)\b/i,
      /\bprepaid\s+tasks?\b/i,
    ],
  },
  {
    id: "toogood",
    severity: "medium",
    title: "Big pay for no experience",
    why: "Very high pay for easy work with no experience needed is how many scams get attention. Check the company before you reply.",
    patterns: [
      /\b(?:earn|make|get|income\s+of)\s+(?:up\s+to\s+)?(?:₱|php|p|\$|usd)\s?\d[\d,.]*k?\s*(?:\+\s*)?(?:a|per|\/|every)\s*(?:day|daily|hour|hr)\b[^.\n]{0,80}\b(?:no\s+experience|no\s+skills?|anyone|students?|easy)\b/i,
      /\b(?:no\s+experience|no\s+skills?\s+(?:needed|required)|anyone\s+can\s+(?:do|apply))\b[^.\n]{0,80}\b(?:earn|make)\s+(?:up\s+to\s+)?(?:₱|php|p|\$|usd)\s?\d[\d,.]*k?\s*(?:\+\s*)?(?:a|per|\/|every)\s*(?:day|daily|hour|hr)\b/i,
    ],
  },
  {
    id: "id_upfront",
    severity: "medium",
    title: "Wants your IDs before an interview",
    why: "Employers ask for government IDs after an offer, for your contract and benefits. Sending them to strangers risks identity theft.",
    patterns: [
      /\b(?:send|submit|attach|provide)\b[^.\n]{0,40}\b(?:valid|government|gov't|two|2)\s+(?:ids?|identification)\b[^.\n]{0,40}\b(?:to\s+apply|with\s+your\s+application|before\s+(?:the\s+)?interview|to\s+(?:reserve|secure)\s+(?:your\s+)?slot)/i,
      /\b(?:selfie|photo)\s+(?:holding|with)\s+(?:your\s+)?(?:id|valid\s+id)\b/i,
    ],
  },
];

/** A short quote around the match: up to ~40 characters either side, kept within its sentence. */
function quoteAround(text: string, start: number, length: number): string {
  const end = start + length;
  const sentenceStart = Math.max(...[".", "!", "?", "\n"].map((c) => text.lastIndexOf(c, start - 1))) + 1;
  const nextStops = [".", "!", "?", "\n"].map((c) => text.indexOf(c, end)).filter((i) => i >= 0);
  const sentenceEnd = nextStops.length ? Math.min(...nextStops) + 1 : text.length;
  let from = Math.max(sentenceStart, start - 40);
  if (from > sentenceStart) from = text.indexOf(" ", from) + 1 || from; // start on a word
  let to = Math.min(sentenceEnd, end + 40);
  if (to < sentenceEnd) to = text.lastIndexOf(" ", to) > end ? text.lastIndexOf(" ", to) : to; // end on a word
  const q = text.slice(from, to).replace(/\s+/g, " ").trim();
  return `${from > sentenceStart ? "…" : ""}${q}${to < sentenceEnd ? "…" : ""}`;
}

/** Words just before a match that turn it around: "NO placement fee", "we never ask you to pay a fee". */
const NEGATED_BEFORE = /\b(?:no|zero|without|free|never|not|don'?t|doesn'?t|won'?t|will\s+not|do\s+not|does\s+not|isn'?t|any|ask(?:ing)?\s+for)\b[^.\n]{0,25}$/i;
/** Words just after that make it harmless: "medical fee shouldered by the company". */
const HARMLESS_AFTER =
  /^[^.\n]{0,40}\b(?:shouldered|covered|paid|provided|waived|reimbursed)\s+by\s+(?:the\s+)?(?:company|employer|us|agency)|^[^.\n]{0,15}\b(?:is|are)\s+(?:free|waived)\b/i;

/** The first match that isn't negated or excused by the words around it. */
function firstReal(text: string, re: RegExp): { index: number; length: number } | null {
  const all = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
  for (const m of text.matchAll(all)) {
    const before = text.slice(Math.max(0, m.index - 40), m.index);
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 60);
    if (NEGATED_BEFORE.test(before) || HARMLESS_AFTER.test(after)) continue;
    return { index: m.index, length: m[0].length };
  }
  return null;
}

/** Warning signs in a job post, most serious first. One flag per kind of sign. */
export function scamFlags(job: { title?: string | null; company?: string | null; description: string; meta?: Record<string, string> }): ScamFlag[] {
  const text = [job.title, job.company, job.description, ...Object.values(job.meta ?? {})].filter(Boolean).join("\n");
  const flags: ScamFlag[] = [];
  for (const rule of RULES) {
    const hit = rule.patterns.map((re) => firstReal(text, re)).find(Boolean);
    if (hit) flags.push({ id: rule.id, severity: rule.severity, title: rule.title, why: rule.why, quote: quoteAround(text, hit.index, hit.length) });
  }
  return flags.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "high" ? -1 : 1));
}
