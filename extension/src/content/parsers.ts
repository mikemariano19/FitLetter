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
