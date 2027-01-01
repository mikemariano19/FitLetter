import { connection } from "next/server";
import { env } from "@/lib/env";
import { peso } from "@/lib/email";
import { esc, htmlPage } from "@/lib/pages";
import { limitsFor, PRICES } from "@/lib/plans";

const FREE = limitsFor({ plan: "free", planStatus: "active", planExpiresAt: null });
const PRO_MONTHLY = peso(PRICES.pro_monthly.amount).replace(/\.00$/, "");

/** The site's front door: what FitLetter is, where to get it, how to reach us. The store lists it as the homepage. */
export async function GET() {
  await connection(); // the store link and contact address come from env at request time
  const store = env.chromeStoreUrl;
  const contact = env.contactEmail;
  return htmlPage({
    title: "Cover letters that fit the job",
    footer: true,
    body: `<h1>Cover letters that fit the job, from your own resume</h1>
<p>FitLetter sits beside the job post in Chrome. It shows how well your resume fits, what's missing, and drafts a cover letter using only what's true in your resume.</p>
<div class="card">
<p style="color:var(--ink);margin:0 0 8px"><strong>Works with</strong> OnlineJobs.ph, JobStreet and LinkedIn. On other sites, click the FitLetter icon to read the job, or paste it.</p>
<p class="small">Free: ${FREE.matchChecks} job checks and ${FREE.drafts} letters a month. Pro: no monthly limits, from ${PRO_MONTHLY} a month.</p>
</div>
${
  store
    ? `<a class="btn" href="${esc(store)}">Add FitLetter to Chrome</a>`
    : `<p class="alert info">FitLetter is in beta. It will be on the Chrome Web Store soon.</p>`
}
${contact ? `<p class="small" style="margin-top:20px">Questions or feedback? Email <a href="mailto:${esc(contact)}">${esc(contact)}</a>.</p>` : ""}`,
  });
}
