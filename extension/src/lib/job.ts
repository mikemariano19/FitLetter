import { readJob, type PageJob } from "../content/parsers";
import { floatingTab, isOpen } from "./floating";
import { jobPageKey } from "./job-pages";
import { readAnyPage, type GuessedJob } from "./any-page";

const SITE_NAMES = { onlinejobs: "OnlineJobs.ph", jobstreet: "JobStreet", linkedin: "LinkedIn", other: "Other site", pasted: "Pasted" } as const;
/** Where a job is from. Sites without a reader of their own go by their address, e.g. "kalibrr.com". */
export const siteName = (job: { site: keyof typeof SITE_NAMES; url: string | null }): string =>
  job.site === "other" && job.url ? new URL(job.url).hostname.replace(/^www\./, "") : SITE_NAMES[job.site];

export type ActiveJob =
  | { status: "found"; job: PageJob }
  | { status: "supported-unreadable"; url: string } // our site, but we couldn't read it (layout changed, still loading)
  | { status: "guess"; guess: GuessedJob } // another site: text that looks like a job, for the user to check
  | { status: "no-job" } // another site, read after a click on the icon, with no job on it
  | { status: "unsupported" }; // not ours to read

/** Asks the content script in the active tab (or the tab the floating panel is on) for the job post (SEC-1: only on request). */
export async function readActiveJob(): Promise<ActiveJob> {
  const tab = floatingTab !== null ? await chrome.tabs.get(floatingTab) : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  // tab.url is only visible on the three job sites, and on a site where the user clicked the toolbar icon.
  if (!tab?.id || !tab.url) return { status: "unsupported" };
  if (!jobPageKey(tab.url)) {
    const ours = chrome.runtime.getManifest().host_permissions?.some((h: string) => tab.url!.startsWith(h.replace("*", "")));
    return (!ours && (await readAnyPage(tab.id))) || { status: "unsupported" };
  }
  try {
    const res = (await chrome.tabs.sendMessage(tab.id, { type: "FITLETTER_GET_JOB" })) as { job: PageJob | null } | undefined;
    if (res?.job) return { status: "found", job: res.job };
  } catch (err) {
    // No content script: the tab was open before FitLetter was installed or updated.
    console.warn("FitLetter: the page reader didn't answer", err);
  }
  const fetched = await readByFetch(tab.url);
  if (fetched) return { status: "found", job: fetched };
  // The site changed its pages: look for the post the way we do on any other site.
  const any = await readAnyPage(tab.id, true);
  return any && any.status !== "no-job" ? any : { status: "supported-unreadable", url: tab.url };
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
