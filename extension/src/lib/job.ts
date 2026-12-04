import type { PageJob } from "../content/parsers";

/** Job pages LetterFit can read today. Others fall back to paste (FR-8). */
const SUPPORTED = [{ site: "onlinejobs" as const, pattern: /^https:\/\/www\.onlinejobs\.ph\/jobseekers\/job\// }];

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

/** Calls back when the user switches tabs or the active tab finishes loading. */
export function onActiveTabChange(cb: () => void): () => void {
  const onActivated = () => cb();
  const onUpdated = (_id: number, info: { status?: string }, tab: chrome.tabs.Tab) => {
    if (tab.active && info.status === "complete") cb();
  };
  chrome.tabs.onActivated.addListener(onActivated);
  chrome.tabs.onUpdated.addListener(onUpdated);
  return () => {
    chrome.tabs.onActivated.removeListener(onActivated);
    chrome.tabs.onUpdated.removeListener(onUpdated);
  };
}
