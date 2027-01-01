/** Job pages FitLetter can read today. Others fall back to paste (FR-8). The id tells one post from another. */
const JOB_PAGES = [
  { site: "onlinejobs", pattern: /^https:\/\/www\.onlinejobs\.ph\/jobseekers\/job\/([^/?#]+)/ },
  // A job page, or a search list with a job open beside it.
  { site: "jobstreet", pattern: /^https:\/\/ph\.jobstreet\.com\/(?:job\/(\d+)|[^#]*[?&]jobId=(\d+))/ },
  { site: "linkedin", pattern: /^https:\/\/www\.linkedin\.com\/jobs\/(?:view\/(?:[^/?#]*-)?(\d+)|[^#]*[?&]currentJobId=(\d+))/ },
] as const;

/** "linkedin:123" for a page showing one job, else null. The same post gives the same key from a list or its own page. */
export function jobPageKey(url: string | null | undefined): string | null {
  if (!url) return null;
  for (const { site, pattern } of JOB_PAGES) {
    const m = pattern.exec(url);
    if (m) return `${site}:${m[1] ?? m[2]}`;
  }
  return null;
}
