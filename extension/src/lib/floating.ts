import type { ScamFlag } from "./scam";
import { jobPageKey } from "./job-pages";
import type { Analysis, JobPost } from "./types";

/**
 * The floating panel: the same app as the side panel, in a frame the content
 * script puts on job pages (src/content/floating.ts). A page change destroys the
 * frame, so what was open is kept per tab in chrome.storage.session: in memory,
 * gone when Chrome closes, and not readable by the page or content scripts.
 */

/** chrome.storage.local: false when the user hid the logo in Settings. */
export const LOGO_KEY = "floatingLogo";
/** chrome.storage.local: how far down the page the logo was dragged, 0 to 1. */
export const LOGO_TOP_KEY = "floatingLogoTop";

const OPEN = "floatingOpen:";
const VIEW = "floatingView:";
/** The tab whose floating panel is moving to the side panel. */
export const HANDOFF_KEY = "floatingHandoff";

export type FloatingMessage =
  /** Content script → worker: which tab is this, and was the panel open here? */
  | { type: "FITLETTER_FLOATING_STATE" }
  | { type: "FITLETTER_FLOATING_SET"; open: boolean }
  /** "Keep open at the side". */
  | { type: "FITLETTER_FLOATING_TO_SIDE" }
  /** Worker → content script: the toolbar icon was clicked. */
  | { type: "FITLETTER_FLOATING_TOGGLE" }
  /** Panel → content script: close. `moved`: the side panel has it now. */
  | { type: "FITLETTER_FLOATING_HIDE"; moved?: boolean };
export type FloatingState = { tabId: number; open: boolean };

/** The tab this copy of the app floats on, or null in the side panel. */
export const floatingTab: number | null = (() => {
  const id = Number(new URLSearchParams(globalThis.location?.search ?? "").get("floating"));
  return Number.isInteger(id) && id > 0 ? id : null;
})();

export async function isOpen(tabId: number): Promise<boolean> {
  return (await chrome.storage.session.get(OPEN + tabId))[OPEN + tabId] === true;
}
export async function setOpen(tabId: number, open: boolean): Promise<void> {
  if (open) await chrome.storage.session.set({ [OPEN + tabId]: true });
  else await chrome.storage.session.remove(OPEN + tabId);
}
export const forgetTab = (tabId: number) => chrome.storage.session.remove([OPEN + tabId, VIEW + tabId]);

/** What to bring back: a match, or the letter for it. */
export type SavedView = {
  userId: string;
  view: "match" | "draft";
  /** The job page it was made on. */
  pageKey: string | null;
  job: JobPost;
  analysis: Analysis;
  scam: ScamFlag[];
  stepsDone: Record<number, boolean>;
  draftId: string | null;
};

const tabKey = async (tabId: number) => jobPageKey((await chrome.tabs.get(tabId)).url);

/** null forgets it: the user went Home. */
export async function saveView(tabId: number, view: Omit<SavedView, "pageKey"> | null): Promise<void> {
  if (!view) return chrome.storage.session.remove(VIEW + tabId);
  const pageKey = jobPageKey(view.job.url) ?? (await tabKey(tabId));
  await chrome.storage.session.set({ [VIEW + tabId]: { ...view, pageKey } satisfies SavedView });
}

const readView = async (tabId: number) => ((await chrome.storage.session.get(VIEW + tabId))[VIEW + tabId] as SavedView | undefined) ?? null;

/**
 * Where this panel should start.
 * Floating: what was open in this tab, unless the page now shows a different job.
 * Side panel: what the floating panel had, if it's open here or is moving over; the floating one then closes.
 */
export async function startingView(userId: string): Promise<SavedView | null> {
  try {
    let view: SavedView | null = null;
    if (floatingTab !== null) {
      view = await readView(floatingTab);
      const key = await tabKey(floatingTab);
      if (view && key && key !== view.pageKey) view = null;
    } else {
      view = await takeOver();
    }
    return view?.userId === userId ? view : null;
  } catch {
    return null; // a nicety: start at Home instead
  }
}

async function takeOver(): Promise<SavedView | null> {
  let tabId = (await chrome.storage.session.get(HANDOFF_KEY))[HANDOFF_KEY] as number | undefined;
  if (tabId === undefined) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !(await isOpen(tab.id))) return null;
    tabId = tab.id;
  }
  const view = await readView(tabId);
  await chrome.storage.session.remove(HANDOFF_KEY);
  await setOpen(tabId, false);
  await chrome.tabs.sendMessage(tabId, { type: "FITLETTER_FLOATING_HIDE", moved: true } satisfies FloatingMessage).catch(() => undefined);
  return view;
}

/** Side panel already open when "Keep open at the side" is pressed. */
export function onHandoff(cb: () => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === "session" && changes[HANDOFF_KEY]?.newValue !== undefined) cb();
  };
  chrome.storage.onChanged?.addListener(listener);
  return () => chrome.storage.onChanged?.removeListener(listener);
}

/** Sign-out: matches are personal, so none stay behind. */
export async function forgetViews(): Promise<void> {
  try {
    const all = await chrome.storage.session.get(null);
    await chrome.storage.session.remove(Object.keys(all).filter((k) => k.startsWith(VIEW)));
  } catch {
    /* nothing stored */
  }
}
