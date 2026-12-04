/** A job post read from the page the user is viewing (FR-7). */
export interface PageJob {
  site: "onlinejobs" | "linkedin" | "jobstreet";
  url: string;
  title: string | null;
  company: string | null;
  location: string | null;
  description: string;
  meta: Record<string, string>;
}

const clean = (s: string | null | undefined) => s?.replace(/\s+/g, " ").trim() || null;

/** Keeps paragraph breaks but collapses runs of blank space. */
function cleanBlock(s: string): string {
  return s
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

/** OnlineJobs.ph job page: h1.job__title, #job-description, and the labelled stat boxes. */
export function parseOnlineJobs(doc: Document, url: string): PageJob | null {
  const descEl = doc.querySelector<HTMLElement>("#job-description, .job-description");
  const description = descEl ? cleanBlock(descEl.innerText || descEl.textContent || "") : "";
  if (description.length < 80) return null;

  const meta: Record<string, string> = {};
  for (const h3 of doc.querySelectorAll("dd h3")) {
    const label = clean(h3.textContent);
    const value = clean(h3.parentElement?.querySelector("p")?.textContent);
    if (label && value) meta[label.toLowerCase()] = value;
  }

  return {
    site: "onlinejobs",
    url,
    title: clean(doc.querySelector(".job__title, h1")?.textContent),
    company: null, // Not shown on public OnlineJobs.ph posts; the backend reads it from the description when stated.
    location: "Remote",
    description,
    meta,
  };
}

/** Fallback for any site that publishes schema.org JobPosting data (NFR-8). */
export function parseJsonLd(doc: Document, url: string, site: PageJob["site"]): PageJob | null {
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    let data: unknown;
    try {
      data = JSON.parse(script.textContent ?? "");
    } catch {
      continue;
    }
    const nodes = (Array.isArray(data) ? data : [data, ...(((data as { "@graph"?: unknown[] })?.["@graph"]) ?? [])]) as Record<string, unknown>[];
    const post = nodes.find((n) => n && n["@type"] === "JobPosting");
    if (!post) continue;
    const html = String(post.description ?? "");
    const tmp = doc.createElement("div");
    tmp.innerHTML = html.replace(/<(br|\/p|\/li)\s*\/?>/gi, "\n$&");
    const description = cleanBlock(tmp.textContent ?? "");
    if (description.length < 80) continue;
    const org = post.hiringOrganization as { name?: string } | undefined;
    const place = (post.jobLocation as { address?: { addressLocality?: string } } | undefined)?.address?.addressLocality;
    return {
      site,
      url,
      title: clean(String(post.title ?? "")),
      company: clean(org?.name),
      location: clean(place) ?? (post.jobLocationType === "TELECOMMUTE" ? "Remote" : null),
      description,
      meta: {},
    };
  }
  return null;
}

/** Text of the first element matching any selector, cleaned to one line. */
function textOf(doc: Document, selectors: string[]): string | null {
  for (const s of selectors) {
    const t = clean(doc.querySelector(s)?.textContent);
    if (t) return t;
  }
  return null;
}

function blockOf(doc: Document, selectors: string[]): string {
  for (const s of selectors) {
    const el = doc.querySelector<HTMLElement>(s);
    const t = el ? cleanBlock(el.innerText || el.textContent || "") : "";
    if (t.length >= 80) return t;
  }
  return "";
}

/**
 * JobStreet (SEEK) job page or search split view. Verified live on
 * ph.jobstreet.com, 2026-12-05: the data-automation attributes below.
 */
export function parseJobStreet(doc: Document, url: string): PageJob | null {
  const description = blockOf(doc, ['[data-automation="jobAdDetails"]']);
  if (!description) return null;
  const meta: Record<string, string> = {};
  const add = (key: string, sel: string) => {
    const v = textOf(doc, [sel]);
    if (v) meta[key] = v;
  };
  add("work type", '[data-automation="job-detail-work-type"]');
  add("classification", '[data-automation="job-detail-classifications"]');
  add("salary", '[data-automation="job-detail-salary"]');
  return {
    site: "jobstreet",
    url,
    title: textOf(doc, ['[data-automation="job-detail-title"]', "h1"]),
    company: textOf(doc, ['[data-automation="advertiser-name"]']),
    location: textOf(doc, ['[data-automation="job-detail-location"]']),
    description,
    meta,
  };
}

/**
 * LinkedIn job view or search split view. LinkedIn blocks automated browsers,
 * so the signed-in selectors could not be checked live; the layers run from
 * most to least specific, and failure falls back to paste (NFR-8).
 */
export function parseLinkedIn(doc: Document, url: string): PageJob | null {
  // Public (signed-out) pages publish JobPosting data.
  const ld = parseJsonLd(doc, url, "linkedin");
  if (ld) return ld;

  let description = blockOf(doc, [
    // signed in
    "#job-details",
    ".jobs-description__content .jobs-box__html-content",
    ".jobs-description-content__text",
    ".jobs-description__container",
    // signed out
    ".show-more-less-html__markup",
    ".description__text",
  ]);
  if (!description) {
    // Last resort: the section headed "About the job".
    const heading = [...doc.querySelectorAll("h2, h3")].find((h) => /about the job/i.test(h.textContent ?? ""));
    const box = heading?.parentElement;
    description = box ? cleanBlock((box as HTMLElement).innerText || box.textContent || "").replace(/^about the job\s*/i, "") : "";
  }
  if (description.length < 80) return null;

  // Tab title reads "Title | Company | LinkedIn", sometimes with a "(3) " unread count.
  const [tTitle, tCompany] = doc.title.replace(/^\(\d+\)\s*/, "").split(" | ");
  return {
    site: "linkedin",
    url,
    title:
      textOf(doc, [".job-details-jobs-unified-top-card__job-title", ".jobs-unified-top-card__job-title", ".top-card-layout__title", "h1"]) ??
      clean(tTitle),
    company:
      textOf(doc, [
        ".job-details-jobs-unified-top-card__company-name",
        ".jobs-unified-top-card__company-name",
        ".topcard__org-name-link",
      ]) ?? (tCompany && tCompany !== "LinkedIn" ? clean(tCompany) : null),
    location:
      textOf(doc, [
        ".job-details-jobs-unified-top-card__primary-description-container .tvm__text",
        ".jobs-unified-top-card__bullet",
        ".topcard__flavor--bullet",
      ]) ?? null,
    description,
    meta: {},
  };
}

/** Which parser applies to a page. */
export function readJob(doc: Document, url: string): PageJob | null {
  const host = new URL(url).hostname;
  if (host === "www.onlinejobs.ph") return parseOnlineJobs(doc, url) ?? parseJsonLd(doc, url, "onlinejobs");
  if (host === "ph.jobstreet.com") return parseJobStreet(doc, url) ?? parseJsonLd(doc, url, "jobstreet");
  if (host === "www.linkedin.com") return parseLinkedIn(doc, url);
  return null;
}
