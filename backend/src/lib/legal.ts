import { peso } from "./email";
import { env } from "./env";
import { esc } from "./pages";
import { GRACE_DAYS, limitsFor, PASS_DAYS, PRICES } from "./plans";

/**
 * SEC-8, SEC-9: the privacy policy and terms, served at /privacy and /terms.
 *
 * Every statement here must stay true of the code. When you change what is
 * stored, who it is shared with or how long it is kept, change this file in
 * the same commit. Facts it relies on:
 * - Resume PDFs are read once and not stored (ResumeDoc.fileUrl is always null).
 * - AI call logs hold the model and token counts only (claude.ts logAiCall, meter.ts).
 * - Account deletion removes every user collection at once (api/account DELETE);
 *   payment events (payments) stay for accounting.
 * - Login requests expire after 15 minutes; rate-limit windows within a day (db.ts TTL indexes).
 * - The extension reads a job page only when its open panel asks (SEC-1), and a page on any
 *   other site only after the user clicks the toolbar icon there (activeTab).
 */
export const LEGAL_UPDATED = "2 January 2027";

const FREE = limitsFor({ plan: "free", planStatus: "active", planExpiresAt: null });
const PAID = limitsFor({ plan: "pro_monthly", planStatus: "active", planExpiresAt: null });

export interface Operator {
  name: string;
  address: string | null;
  contact: string;
  privacy: string;
}

/** Null when the operator details are not configured yet (see .env.example). */
export function operator(): Operator | null {
  if (!env.legalName || !env.contactEmail) return null;
  return { name: env.legalName, address: env.legalAddress, contact: env.contactEmail, privacy: env.privacyEmail ?? env.contactEmail };
}

const mail = (addr: string) => `<a href="mailto:${esc(addr)}">${esc(addr)}</a>`;

export function privacyHtml(op: Operator): string {
  return `<article class="doc">
<h1>Privacy policy</h1>
<p class="meta">Last updated ${LEGAL_UPDATED}</p>
<p class="lede">FitLetter reads your resume and the job post you're looking at, so it can show how well you fit and help you write a cover letter. Your resume holds personal details, so we collect as little as we can, never sell it, never use it to train AI, and let you delete everything whenever you like.</p>

<nav aria-label="On this page"><ul>
<li><a href="#who">Who runs FitLetter</a></li>
<li><a href="#collect">What we collect</a></li>
<li><a href="#why">Why we use it</a></li>
<li><a href="#share">Who helps us</a></li>
<li><a href="#keep">How long we keep it</a></li>
<li><a href="#rights">Your rights</a></li>
<li><a href="#security">Keeping it safe</a></li>
<li><a href="#changes">Changes and contact</a></li>
</ul></nav>

<h2 id="who">Who runs FitLetter</h2>
<p>FitLetter is run by ${esc(op.name)}${op.address ? `, ${esc(op.address)}` : ""}. We are the personal information controller for the data described here, under the Philippine Data Privacy Act of 2012 (Republic Act 10173). For anything about your data, email ${mail(op.privacy)}.</p>

<h2 id="collect">What we collect</h2>
<table>
<thead><tr><th scope="col">What</th><th scope="col">Details</th></tr></thead>
<tbody>
<tr><td>Your account</td><td>Your email address and, if you sign in with Google, the name on your Google account. If you use an email link instead, we keep a one-time sign-in request for 15 minutes.</td></tr>
<tr><td>Your resume</td><td>When you upload a PDF, we read it once to pull out your name, contact details, summary, skills, work history, projects and education. <strong>We don't keep the PDF file</strong>, only those details, which you can check and edit.</td></tr>
<tr><td>Job posts you check</td><td>The title, company, location, description and web address of a job post, when you tap <em>Check my fit</em> or paste a job description. FitLetter can read job posts on OnlineJobs.ph, JobStreet and LinkedIn. There, it reads only the job post on the page you have open, and only while the FitLetter panel is open. On any other site, it can read a page only after you click the FitLetter icon there, to look for a job post, until you leave that site or close the tab. What it finds stays on your computer until you tap <em>Check my fit</em>, except that a job's title, company and description are checked against your own tracker, to warn you if you've already applied. It doesn't read your browsing history or any page you haven't opened it on.</td></tr>
<tr><td>What FitLetter makes for you</td><td>Fit scores, suggested resume changes, cover letters, answers to employers' application questions, follow-up and thank-you messages, interview prep, and your tracker: the jobs you save, their status, your notes, the dates you add (such as interviews), follow-up reminder dates and the letter you copied. We also keep the problems our review found in your letters (the kind of problem, how often, and the last few review notes), so your next letters avoid them. From each problem we may also keep a general writing rule, with nothing about you in it (no names, companies, numbers or quotes), to improve letters for similar jobs for everyone.</td></tr>
<tr><td>Usage</td><td>How many job checks, letters and AI actions you use each month, so we can apply plan limits, and how much AI work each request took, so we can keep costs in check. This never includes what you wrote or what the AI wrote.</td></tr>
<tr><td>Payments</td><td>Your plan, its dates, and the payment records PayMongo sends us (amount, status, reference). <strong>Your card and e-wallet details go straight to PayMongo</strong>; they never reach FitLetter.</td></tr>
<tr><td>Technical data</td><td>Your IP address, used for a day at most to stop abuse such as floods of sign-in emails. Our hosting provider also keeps standard request logs for a short time.</td></tr>
</tbody>
</table>
<p>The extension keeps your sign-in token and your own edits to letters on your computer, in Chrome's storage for FitLetter. Signing out removes both, and edits are removed after 90 days. FitLetter has no ads, no analytics trackers and no third-party cookies.</p>
<p><strong>About sensitive details.</strong> Resumes often include things the law treats as sensitive, such as your education, age, marital status or government ID numbers. We use them only to match you to jobs and write your letters, because you chose to give them to us. If you'd rather not share something, remove it from your resume before uploading, or delete it on the review screen.</p>

<h2 id="why">Why we use it</h2>
<ul>
<li><strong>To give you FitLetter:</strong> score your fit, suggest resume changes, write letters, answers and messages, prepare you for interviews and keep your tracker. This is the service you sign up for.</li>
<li><strong>To run your plan:</strong> apply free limits, take payments, send receipts and reminders, and keep payment records the tax law asks us to keep.</li>
<li><strong>To keep FitLetter safe and affordable:</strong> stop abuse and watch what the AI costs.</li>
<li><strong>To reply to you</strong> when you write to us.</li>
</ul>
<p>We don't sell your data, rent it, or use it for advertising. <strong>We never use your data to train AI models</strong>, and neither does our AI provider.</p>

<h2 id="share">Who helps us</h2>
<p>These companies process data for us, only to provide FitLetter, under contracts that limit what they can do with it. Some of them store data outside the Philippines, for example in the United States.</p>
<table>
<thead><tr><th scope="col">Company</th><th scope="col">What they do</th></tr></thead>
<tbody>
<tr><td>Anthropic</td><td>Its Claude AI reads your resume and job posts to produce scores, suggestions and letters. Under its commercial terms, Anthropic doesn't train its models on this data.</td></tr>
<tr><td>MongoDB (Atlas)</td><td>Stores FitLetter's database.</td></tr>
<tr><td>Vercel</td><td>Hosts FitLetter's server.</td></tr>
<tr><td>Resend</td><td>Sends sign-in links, receipts and reminders by email.</td></tr>
<tr><td>PayMongo</td><td>Takes payments. PayMongo has its own privacy policy for the payment details you give it.</td></tr>
<tr><td>Google</td><td>Signs you in, if you choose Google sign-in.</td></tr>
</tbody>
</table>
<p>We share data with anyone else only if the law requires it, for example a valid court order.</p>

<h2 id="keep">How long we keep it</h2>
<ul>
<li>Everything stays while you have an account, and you can delete any resume, letter or tracker entry at any time.</li>
<li><strong>When you delete your account</strong> (Settings → Delete account), we delete your account, resumes, job posts, scores, letters, tracker and usage right away. Copies in our database backups are gone within 30 days.</li>
<li>We keep payment records for as long as Philippine tax and accounting rules require, and use them for nothing else.</li>
<li>Sign-in requests are deleted after 15 minutes, and IP-based abuse counters within a day.</li>
</ul>

<h2 id="rights">Your rights</h2>
<p>Under the Data Privacy Act you have the right to:</p>
<ul>
<li><strong>Be informed</strong> about how we use your data. That's this page.</li>
<li><strong>Get a copy of your data.</strong> In FitLetter, open Settings and choose <em>Download my data</em> to get everything as a file you can keep or take elsewhere.</li>
<li><strong>Correct it.</strong> Edit your resume details in FitLetter at any time.</li>
<li><strong>Delete it</strong>, piece by piece or all at once by deleting your account.</li>
<li><strong>Object or withdraw consent.</strong> Stop using FitLetter and delete your account. We'll stop processing your data.</li>
<li><strong>Complain.</strong> Write to us first at ${mail(op.privacy)} and we'll try to put it right. You can also complain to the National Privacy Commission at <a href="https://privacy.gov.ph">privacy.gov.ph</a>.</li>
</ul>

<h2 id="security">Keeping it safe</h2>
<p>All traffic to FitLetter uses HTTPS. Our database provider encrypts stored data. Our AI and payment keys live only on our server, never in the extension. Only the people who run FitLetter can reach the database. If a breach ever puts your data at risk, we'll tell you and the National Privacy Commission, as the Data Privacy Act requires.</p>
<p>FitLetter is for job seekers aged 18 and over.</p>

<h2 id="changes">Changes and contact</h2>
<p>If we change this policy, we'll update the date at the top. If a change affects how we use your data, we'll tell you in FitLetter or by email before it applies.</p>
<p>Questions or requests: ${mail(op.privacy)}.</p>
</article>`;
}

export function termsHtml(op: Operator): string {
  const p = (k: keyof typeof PRICES) => peso(PRICES[k].amount).replace(/\.00$/, "");
  return `<article class="doc">
<h1>Terms of use</h1>
<p class="meta">Last updated ${LEGAL_UPDATED}</p>
<p class="lede">These terms are the agreement between you and ${esc(op.name)}, who runs FitLetter. By using FitLetter you agree to them, so please read them. They're short.</p>

<h2>What FitLetter does</h2>
<p>FitLetter is a Chrome extension that compares your resume with a job post, shows how well you fit, suggests honest changes to your resume and drafts cover letters using facts from your own resume. FitLetter isn't connected to OnlineJobs.ph, JobStreet, LinkedIn or any employer. Using it doesn't promise you an interview or a job.</p>

<h2>Your part</h2>
<ul>
<li><strong>Check everything before you send it.</strong> FitLetter uses AI, and AI can get things wrong. You're responsible for what you send to employers.</li>
<li>Upload only your own resume, and only information that's true.</li>
<li>Keep your email account secure: it's how you sign in.</li>
<li>Follow the rules of the job sites you use.</li>
<li>Don't misuse FitLetter: no automated or bulk use, no attempts to get around plan limits or security, no reselling it, and nothing unlawful or harmful.</li>
</ul>

<h2>Plans and payment</h2>
<table>
<thead><tr><th scope="col">Plan</th><th scope="col">Price</th><th scope="col">What you get</th></tr></thead>
<tbody>
<tr><td>Free</td><td>₱0</td><td>${FREE.matchChecks} job checks and ${FREE.drafts} cover letters a month (they reset on the 1st, Manila time), 1 resume with up to ${FREE.projectLinks} linked projects, ${FREE.letterVersions} saved versions of each letter, up to ${FREE.trackerEntries} tracked jobs.</td></tr>
<tr><td>Pro, monthly</td><td>${p("pro_monthly")} a month</td><td>No monthly check or letter limits, up to ${PAID.resumeVersions} resume versions, ${PAID.projectLinks} linked projects per resume, ${PAID.letterVersions} saved versions of each letter, resume tweaks, all letter tones, unlimited tracking. Renews every month.</td></tr>
<tr><td>Pro, yearly</td><td>${p("pro_yearly")} a year</td><td>Pro, renewing every year. We email you 3 days before it renews.</td></tr>
<tr><td>Job Hunt Pass</td><td>${p("pass")} once</td><td>Pro for ${PASS_DAYS} days. It doesn't renew on its own.</td></tr>
</tbody>
</table>
<ul>
<li>Prices are in Philippine pesos. PayMongo takes the payment; we never see your card or e-wallet details.</li>
<li><strong>Fair use.</strong> Paid plans include up to ${PAID.aiActions} AI actions a month, far more than a busy job hunt needs. If you reach it, you'll get your actions back on the 1st.</li>
<li><strong>Cancelling.</strong> Cancel Pro any time in Settings. You keep Pro until the end of the period you paid for, then move to Free.</li>
<li><strong>Failed payments.</strong> If a renewal fails, you keep Pro for ${GRACE_DAYS} more days while you sort it out, then move to Free.</li>
<li>Moving to Free never deletes your resumes, letters or tracker.</li>
<li>We may change prices or plans. We'll tell you before a change affects a plan you're paying for, and it applies from your next renewal.</li>
</ul>

<h2>Refunds</h2>
<p>If FitLetter isn't for you, email ${mail(op.contact)} <strong>within 7 days of your first payment</strong>. If you've used fewer than 5 AI actions in that time, we'll refund it in full. Otherwise payments aren't refundable, except where the law says they must be.</p>

<h2>Your content</h2>
<p>Your resume, letters and notes are yours. You let us process them only to run FitLetter for you, as our <a href="/privacy">privacy policy</a> explains. The letters FitLetter writes for you are yours to use however you like.</p>

<h2>Changes, suspension and ending</h2>
<p>We keep improving FitLetter, so features may change. We may suspend accounts that break these terms. You can stop using FitLetter and delete your account at any time. If we ever shut FitLetter down, we'll give you at least 30 days' notice and refund unused paid time.</p>

<h2>The legal bits</h2>
<p>We work to keep FitLetter available and accurate, but we provide it as it is, without guarantees that it's error-free or always available. As far as the law allows, we aren't liable for indirect losses, such as a missed job opportunity. Our total liability to you is limited to what you paid us in the 12 months before the claim. Nothing in these terms takes away rights you have under Philippine consumer law.</p>
<p>These terms are governed by the laws of the Philippines. If we change them, we'll update the date above and tell you about important changes before they apply.</p>

<h2>Contact</h2>
<p>${esc(op.name)}${op.address ? `, ${esc(op.address)}` : ""}. Email ${mail(op.contact)}.</p>
</article>`;
}
