/** A job post read from the page the user is viewing (FR-7). */
export interface PageJob {
  /** other: any site, read after a click on the toolbar icon (lib/any-page.ts). */
  site: "onlinejobs" | "linkedin" | "jobstreet" | "other";
  url: string;
  title: string | null;
  company: string | null;
  location: string | null;
  description: string;
  meta: Record<string, string>;
}

export const clean = (s: string | null | undefined) => s?.replace(/\s+/g, " ").trim() || null;

/** Keeps paragraph breaks but collapses runs of blank space. */
export function cleanBlock(s: string): string {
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

/** HTML to plain text with line breaks kept. Parsed in its own document, so nothing in it runs or loads. */
function htmlText(html: string): string {
  const read = (h: string) =>
    new DOMParser().parseFromString(h.replace(/<(br|\/p|\/li|\/h\d|\/div|\/ul|\/ol|\/tr)\b/gi, "\n$&"), "text/html").body.textContent ?? "";
  const text = read(html);
  // Some sites escape the HTML twice.
  return cleanBlock(/<\/?(p|br|li|ul|div|strong|h\d)\b/i.test(text) ? read(text) : text);
}

type LdNode = Record<string, unknown>;
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? clean(htmlText(String(v)))?.slice(0, 200) || null : null);

/** "PHP 25,000 – 30,000 per month" from schema.org's baseSalary. */
function salaryOf(post: LdNode): string | null {
  const base = post.baseSalary as LdNode | undefined;
  const value = (typeof base?.value === "object" ? base.value : base) as LdNode | undefined;
  const amounts = [value?.minValue, value?.maxValue, value?.minValue === undefined ? value?.value : undefined].map(Number).filter((n) => n > 0);
  if (!amounts.length) return null;
  const unit = str(value?.unitText)?.toLowerCase();
  return [str(base?.currency), [...new Set(amounts)].map((n) => n.toLocaleString("en-PH")).join(" – "), unit && `per ${unit}`].filter(Boolean).join(" ");
}

/** Every schema.org JobPosting in one block of JSON-LD. Job sites publish it for Google. */
export function jobPostings(json: string, url: string, site: PageJob["site"]): PageJob[] {
  let data: unknown;
  try {
    // Some sites wrap it in comments or leave raw line breaks inside the text.
    data = JSON.parse(json.slice(json.search(/[[{]/), Math.max(json.lastIndexOf("}"), json.lastIndexOf("]")) + 1).replace(/[\u0000-\u001f]+/g, " "));
  } catch {
    return [];
  }
  const nodes = list(data).flatMap((d) => [d, ...list((d as LdNode | null)?.["@graph"])]) as (LdNode | null)[];
  /** { "@id": … } points to a fuller entry elsewhere in the block. */
  const full = (v: unknown): LdNode | string | undefined => {
    const ref = v as LdNode | string | undefined;
    if (!ref || typeof ref !== "object" || !ref["@id"]) return ref;
    return { ...nodes.find((n) => n && n["@id"] === ref["@id"] && n !== ref), ...ref };
  };
  return nodes
    .filter((n): n is LdNode => !!n && list(n["@type"]).includes("JobPosting"))
    .map((post) => {
      const org = full(list(post.hiringOrganization)[0]);
      const place = full(list(post.jobLocation)[0]);
      const address = typeof place === "object" ? (list(place.address)[0] as LdNode | string | undefined) : place;
      const type = list(post.employmentType).map(str).filter(Boolean).join(", ").toLowerCase().replace(/_/g, " ");
      const salary = salaryOf(post);
      return {
        site,
        url,
        title: str(post.title),
        company: str(typeof org === "object" ? org?.name : org),
        location: str(typeof address === "object" ? (address?.addressLocality ?? address?.addressRegion) : address) ?? (post.jobLocationType === "TELECOMMUTE" ? "Remote" : null),
        description: htmlText(String(post.description ?? "")).slice(0, 30_000).trim(),
        meta: {
          ...(type && { "work type": (type[0].toUpperCase() + type.slice(1)).slice(0, 200) }),
          ...(salary && { salary }),
        },
      };
    })
    .filter((p) => p.description.length >= 80);
}

/** Fallback for any site that publishes schema.org JobPosting data (NFR-8). */
export function parseJsonLd(doc: Document, url: string, site: PageJob["site"]): PageJob | null {
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    const [post] = jobPostings(script.textContent ?? "", url, site);
    if (post) return post;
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
    if (t.length >= 80) return t.replace(/^about the job\s*/i, "");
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

const innerText = (el: Element) => (el as HTMLElement).innerText || el.textContent || "";
const firstLine = (el: Element) => clean(innerText(el).trim().split("\n")[0]?.replace(/\(verified job\)/i, ""));

/** The page, plus any part of it kept in an open shadow root or a frame from the same site. */
function rootsOf(root: Document | ShadowRoot, depth = 0): (Document | ShadowRoot)[] {
  const roots = [root];
  if (depth > 3) return roots;
  for (const el of root.querySelectorAll("*")) {
    if (el.shadowRoot) roots.push(...rootsOf(el.shadowRoot, depth + 1));
    if (el.localName !== "iframe") continue;
    try {
      const inner = (el as HTMLIFrameElement).contentDocument;
      if (inner) roots.push(...rootsOf(inner, depth + 1));
    } catch {
      /* another site's frame */
    }
  }
  return roots;
}

const ABOUT = /^about the job$/i;
const JOB_ID = /(?:currentJobId=|\/jobs\/view\/(?:[^/?#]*-)?)(\d+)/;

/**
 * LinkedIn's newer pages have generated class names that keep changing, so this
 * goes by what the user sees: the section headed "About the job", then the
 * nearest link to the same job (its title) and to a company page above it.
 */
function readAboutTheJob(doc: Document, url: string): Omit<PageJob, "site" | "url" | "meta"> | null {
  const headings = rootsOf(doc).flatMap((root) =>
    [...root.querySelectorAll("h1, h2, h3, h4, span, p, div, strong")].filter(
      (el) => (el.textContent ?? "").length < 40 && ABOUT.test(el.textContent?.trim() ?? "") && ![...el.children].some((c) => ABOUT.test(c.textContent?.trim() ?? "")),
    ),
  );
  const heading = headings.find((h) => h.getClientRects().length > 0) ?? headings[0];
  if (!heading) return null;

  // The smallest box with the heading and real text in it.
  let box: Element | null = heading.parentElement;
  let description = "";
  for (; box; box = box.parentElement) {
    const text = innerText(box);
    const at = text.search(/^[ \t]*about the job[ \t]*$/im);
    description = cleanBlock((at < 0 ? text : text.slice(at)).replace(/^\s*about the job\s*/i, "")).replace(/\s*(…|\.\.\.)\s*(see )?(more|less)$/i, "");
    if (description.length >= 80) break;
  }
  if (!box) return null;

  const above = (el: Element) => !!(el.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING);
  const id = JOB_ID.exec(url)?.[1];
  let title: string | null = null;
  let company: string | null = null;
  let pane: Element = box;
  for (let el: ParentNode | null = box; el && !(title && company); el = el.parentNode) {
    const links = [...el.querySelectorAll<HTMLAnchorElement>("a[href]")].filter(above);
    const href = (a: Element) => a.getAttribute("href") ?? "";
    if (id)
      title ??=
        links
          .filter((a) => JOB_ID.exec(href(a))?.[1] === id && !/\/apply\b/i.test(href(a)) && !/^(easy )?apply|^save/i.test(innerText(a).trim()))
          .map(firstLine)
          .find((t) => t && t.length > 2) ?? null;
    // Links to other jobs: this takes in the results list, whose companies aren't this job's.
    if (links.some((a) => (JOB_ID.exec(href(a))?.[1] ?? id) !== id)) break;
    // The nearest company link to the description.
    company ??= links.filter((a) => href(a).includes("/company/")).map(firstLine).filter(Boolean).at(-1) ?? null;
    if (el instanceof Element) pane = el;
  }

  // Lines of the header, for what the links didn't give: "Title", then "Company • Place".
  const text = innerText(pane);
  const end = text.search(/^[ \t]*about the job[ \t]*$/im);
  const lines = (end < 0 ? "" : text.slice(0, end)).split("\n").map((l) => l.trim()).filter(Boolean);
  const pair = lines.map((l) => /^[^•]{2,80} • [^•]{2,}$/.test(l)).lastIndexOf(true);
  const [pairCompany, pairPlace] = pair >= 0 ? lines[pair].split(" • ") : [];
  if (pairCompany && (!company || company === pairCompany)) {
    company = pairCompany;
    if (!title && pair > 0) title = clean(lines[pair - 1].replace(/\(verified job\)/i, ""));
  }
  const dated = lines.filter((l) => /^[^·]{2,80} · .*\b(ago|applicants?|applied|clicked)\b/i.test(l)).at(-1);
  return { title, company, location: clean(pairPlace) ?? clean(dated?.split(" · ")[0]), description };
}

/**
 * LinkedIn job view or search split view. LinkedIn blocks automated browsers,
 * so the signed-in pages could not be checked live; the layers run from
 * most to least specific, and failure falls back to paste (NFR-8).
 */
export function parseLinkedIn(doc: Document, url: string): PageJob | null {
  // Public (signed-out) pages publish JobPosting data.
  const ld = parseJsonLd(doc, url, "linkedin");
  if (ld) return ld;

  const onePost = /\/jobs\/view\//.test(url);
  const description = blockOf(doc, [
    // signed in
    "#job-details",
    ".jobs-description__content .jobs-box__html-content",
    ".jobs-description-content__text",
    ".jobs-description__container",
    // signed out
    ".show-more-less-html__markup",
    ".description__text",
  ]);
  // On a job's own page the tab title reads "Title | Company | LinkedIn", sometimes with a "(3) " unread count.
  // Beside search results it describes the search instead.
  const tab = doc.title.replace(/^\(\d+\+?\)\s*/, "").split(" | ");
  const [tTitle, tCompany] = onePost && tab.length > 2 ? tab : [];

  if (!description) {
    const job = readAboutTheJob(doc, url);
    return job && { site: "linkedin", url, ...job, title: job.title ?? clean(tTitle), company: job.company ?? clean(tCompany), meta: {} };
  }
  return {
    site: "linkedin",
    url,
    title:
      textOf(doc, [".job-details-jobs-unified-top-card__job-title", ".jobs-unified-top-card__job-title", ".top-card-layout__title", ...(onePost ? ["h1"] : [])]) ??
      clean(tTitle),
    company:
      textOf(doc, [
        ".job-details-jobs-unified-top-card__company-name",
        ".jobs-unified-top-card__company-name",
        ".topcard__org-name-link",
      ]) ?? clean(tCompany),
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
