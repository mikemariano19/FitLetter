import { readJob, type PageJob } from "../content/parsers";
import { floatingTab, isOpen } from "./floating";
import { jobPageKey } from "./job-pages";

export const SITE_NAMES = { onlinejobs: "OnlineJobs.ph", jobstreet: "JobStreet", linkedin: "LinkedIn" } as const;

export type ActiveJob =
  | { status: "found"; job: PageJob }
  | { status: "supported-unreadable"; url: string } // our site, but we couldn't read it (layout changed, still loading)
  | { status: "unsupported" };

/** Asks the content script in the active tab (or the tab the floating panel is on) for the job post (SEC-1: only on request). */
export async function readActiveJob(): Promise<ActiveJob> {
  const tab = floatingTab !== null ? await chrome.tabs.get(floatingTab) : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  // tab.url is only visible for hosts we have permission for, which is exactly the supported sites.
  if (!tab?.id || !tab.url || !jobPageKey(tab.url)) return { status: "unsupported" };
  try {
    const res = (await chrome.tabs.sendMessage(tab.id, { type: "FITLETTER_GET_JOB" })) as { job: PageJob | null } | undefined;
    if (res?.job) return { status: "found", job: res.job };
  } catch (err) {
    // No content script: the tab was open before FitLetter was installed or updated.
    console.warn("FitLetter: the page reader didn't answer", err);
  }
  const fetched = await readByFetch(tab.url);
  return fetched ? { status: "found", job: fetched } : { status: "supported-unreadable", url: tab.url };
}

/**
 * Fallback when the page reader can't answer: load the same job page (the host
 * permission allows it) and read its HTML. Still only on request (SEC-1).
 * Job sites that build the post with scripts may give nothing here; then the user pastes it.
 */
async function readByFetch(url: string): Promise<PageJob | null> {
  try {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) return null;
    const doc = new DOMParser().parseFromString(await res.text(), "text/html");
    return readJob(doc, url);
  } catch (err) {
    console.warn("FitLetter: couldn't load the job page", err);
    return null;
  }
}

/**
 * Calls back when the user switches tabs, the active tab finishes loading, or
 * its URL changes without a reload (LinkedIn and JobStreet open jobs in place).
 * In-place changes wait a moment for the new job to render. The floating panel
 * follows only its own tab, and not while hidden: a job is read only with the
 * panel open.
 */
export function onActiveTabChange(cb: () => void): () => void {
  let timer: number | undefined;
  const changed = async () => {
    if (floatingTab === null || (await isOpen(floatingTab))) cb();
  };
  const later = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void changed(), 900);
  };
  const onActivated = () => {
    if (floatingTab === null) cb();
  };
  const onUpdated = (id: number, info: { status?: string; url?: string }, tab: chrome.tabs.Tab) => {
    if (floatingTab !== null ? id !== floatingTab : !tab.active) return;
    if (info.url) later();
    else if (info.status === "complete") void changed();
  };
  chrome.tabs.onActivated.addListener(onActivated);
  chrome.tabs.onUpdated.addListener(onUpdated);
  return () => {
    window.clearTimeout(timer);
    chrome.tabs.onActivated.removeListener(onActivated);
    chrome.tabs.onUpdated.removeListener(onUpdated);
  };
}
