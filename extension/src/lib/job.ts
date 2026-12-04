import type { PageJob } from "../content/parsers";

/** Job pages LetterFit can read today. Others fall back to paste (FR-8). */
const SUPPORTED = [
  { site: "onlinejobs" as const, pattern: /^https:\/\/www\.onlinejobs\.ph\/jobseekers\/job\// },
  // A job page, or a search list with a job open beside it.
  { site: "jobstreet" as const, pattern: /^https:\/\/ph\.jobstreet\.com\/(job\/\d+|[^#]*[?&]jobId=\d+)/ },
  { site: "linkedin" as const, pattern: /^https:\/\/www\.linkedin\.com\/jobs\/(view\/\d+|[^#]*[?&]currentJobId=\d+)/ },
];

export const SITE_NAMES = { onlinejobs: "OnlineJobs.ph", jobstreet: "JobStreet", linkedin: "LinkedIn" } as const;

export type ActiveJob =
  | { status: "found"; job: PageJob }
  | { status: "supported-unreadable"; url: string } // our site, but we couldn't read it (layout changed, still loading)
  | { status: "unsupported" };

/** Asks the content script in the active tab for the job post (SEC-1: only on request). */
export async function readActiveJob(): Promise<ActiveJob> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  // tab.url is only visible for hosts we have permission for, which is exactly the supported sites.
  if (!tab?.id || !tab.url || !SUPPORTED.some((s) => s.pattern.test(tab.url!))) return { status: "unsupported" };
  try {
    const res = (await chrome.tabs.sendMessage(tab.id, { type: "LETTERFIT_GET_JOB" })) as { job: PageJob | null } | undefined;
    return res?.job ? { status: "found", job: res.job } : { status: "supported-unreadable", url: tab.url };
  } catch {
    // No content script yet: the tab was open before LetterFit was installed or updated.
    return { status: "supported-unreadable", url: tab.url };
  }
}

/**
 * Calls back when the user switches tabs, the active tab finishes loading, or
 * its URL changes without a reload (LinkedIn and JobStreet open jobs in place).
 * In-place changes wait a moment for the new job to render.
 */
export function onActiveTabChange(cb: () => void): () => void {
  let timer: number | undefined;
  const later = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(cb, 900);
  };
  const onActivated = () => cb();
  const onUpdated = (_id: number, info: { status?: string; url?: string }, tab: chrome.tabs.Tab) => {
    if (!tab.active) return;
    if (info.url) later();
    else if (info.status === "complete") cb();
  };
  chrome.tabs.onActivated.addListener(onActivated);
  chrome.tabs.onUpdated.addListener(onUpdated);
  return () => {
    window.clearTimeout(timer);
    chrome.tabs.onActivated.removeListener(onActivated);
    chrome.tabs.onUpdated.removeListener(onUpdated);
  };
}
