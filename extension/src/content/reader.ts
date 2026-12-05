import { readJob } from "./parsers";

// SEC-1: reads only this page, only when the side panel asks.
chrome.runtime.onMessage.addListener((message: { type?: string }, _sender, sendResponse) => {
  if (message?.type !== "FITLETTER_GET_JOB") return false;
  try {
    sendResponse({ job: readJob(document, location.href) });
  } catch {
    sendResponse({ job: null });
  }
  return false;
});
