import { parseJsonLd, parseOnlineJobs } from "./parsers";

// SEC-1: reads only this page, only when the side panel asks.
chrome.runtime.onMessage.addListener((message: { type?: string }, _sender, sendResponse) => {
  if (message?.type !== "LETTERFIT_GET_JOB") return false;
  const url = location.href;
  try {
    sendResponse({ job: parseOnlineJobs(document, url) ?? parseJsonLd(document, url, "onlinejobs") });
  } catch {
    sendResponse({ job: null });
  }
  return false;
});
