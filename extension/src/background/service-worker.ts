import { api, getToken } from "../lib/api";
import { forgetTab, HANDOFF_KEY, isOpen, setOpen, type FloatingMessage, type FloatingState } from "../lib/floating";
import { attentionCount, eventTitle, followUpsDue, NOTIFY_KEY, OPEN_APPLICATION_KEY, upcomingEvents, whenPhrase } from "../lib/reminders";

// Clicking the toolbar icon opens the side panel (no popup is defined).
// The property is openPanelOnActionClick, not openPanelOnActionIconClick.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((err: unknown) => {
  console.error("Failed to set side panel behavior", err);
});

// The floating panel on job pages: remembers per tab whether it's open, and moves it to the side panel.
chrome.runtime.onMessage.addListener((message: FloatingMessage, sender, sendResponse) => {
  const tab = sender.tab;
  if (tab?.id === undefined) return false;
  const tabId = tab.id;
  switch (message?.type) {
    case "FITLETTER_FLOATING_STATE":
      void isOpen(tabId).then((open) => sendResponse({ tabId, open } satisfies FloatingState));
      return true;
    case "FITLETTER_FLOATING_SET":
      void setOpen(tabId, message.open);
      return false;
    case "FITLETTER_FLOATING_TO_SIDE":
      // open() counts as the user's click only if nothing is awaited before it.
      Promise.all([chrome.sidePanel.open({ windowId: tab.windowId }), chrome.storage.session.set({ [HANDOFF_KEY]: tabId })]).then(
        () => sendResponse({ ok: true }),
        (err: unknown) => {
          console.warn("FitLetter: couldn't open the side panel", err);
          void chrome.storage.session.remove(HANDOFF_KEY);
          sendResponse({ ok: false });
        },
      );
      return true;
    default:
      return false;
  }
});
chrome.tabs.onRemoved.addListener((tabId) => void forgetTab(tabId));

/**
 * Reminders. Once an hour, read the tracker and:
 * - show a Chrome notification, once each, for a follow-up that has come due
 *   and for an interview or other date in the next 24 hours;
 * - put the count of things needing attention on the toolbar icon.
 * The user can turn this off in Settings. Signed out, it does nothing.
 */
const ALARM = "reminders";
const NOTIFIED_KEY = "notifiedReminders";

async function ensureAlarm() {
  if (!(await chrome.alarms.get(ALARM))) await chrome.alarms.create(ALARM, { periodInMinutes: 60, delayInMinutes: 1 });
}

async function setBadge(n: number) {
  // Red reads as "needs you" at a glance. Chrome sets the badge's size and padding; short text keeps it small.
  await chrome.action.setBadgeBackgroundColor({ color: "#d92d20" });
  await chrome.action.setBadgeTextColor({ color: "#ffffff" });
  await chrome.action.setBadgeText({ text: n > 0 ? (n > 9 ? "9+" : String(n)) : "" });
}

async function checkReminders(notify: boolean) {
  const { [NOTIFY_KEY]: pref } = await chrome.storage.local.get(NOTIFY_KEY);
  if (pref === false || !(await getToken())) return setBadge(0);

  let apps;
  try {
    ({ applications: apps } = await api.listApplications());
  } catch {
    return; // offline or signed out: try again next hour
  }
  const now = new Date();
  await setBadge(attentionCount(apps, now));
  if (!notify) return;

  const { [NOTIFIED_KEY]: seen = [] } = (await chrome.storage.local.get(NOTIFIED_KEY)) as { [NOTIFIED_KEY]?: string[] };
  const sent = new Set(seen);
  const show = async (key: string, applicationId: string, title: string, message: string) => {
    if (sent.has(key)) return;
    sent.add(key);
    await chrome.notifications.create(`${applicationId}|${key}`, {
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon-128.png"),
      title,
      message,
      priority: 1,
    });
  };

  for (const a of followUpsDue(apps, now)) {
    const job = [a.job?.title, a.job?.company].filter(Boolean).join(" at ") || "a job you applied to";
    await show(`fu:${a.id}:${a.followUpAt}`, a.id, "Time to follow up?", `No reply yet from ${job}. A short, polite follow-up email can help.`);
  }
  for (const { application: a, event: e } of upcomingEvents(apps, now, 1)) {
    const hoursAway = (Date.parse(e.at) - now.getTime()) / 3_600_000;
    if (!e.allDay && (hoursAway < 0 || hoursAway > 24)) continue;
    // "Interview today at 9:00 PM", "Interview tomorrow"
    const title = `${eventTitle(e)} ${whenPhrase(e, now)}`;
    const job = [a.job?.title, a.job?.company].filter(Boolean).join(" at ");
    await show(`ev:${e.id}:${e.at}`, a.id, title, [job, e.kind === "other" ? "" : e.note].filter(Boolean).join(". "));
  }
  // Keep the most recent keys only.
  await chrome.storage.local.set({ [NOTIFIED_KEY]: [...sent].slice(-300) });
}

chrome.runtime.onInstalled.addListener(() => void ensureAlarm().then(() => checkReminders(false)));
chrome.runtime.onStartup.addListener(() => void ensureAlarm().then(() => checkReminders(true)));
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) void checkReminders(true);
});

// The panel asks for a badge refresh after the tracker changes or the setting flips.
chrome.runtime.onMessage.addListener((message: { type?: string }) => {
  if (message?.type === "FITLETTER_REMINDERS_CHANGED") void ensureAlarm().then(() => checkReminders(false));
  return false;
});

// Clicking a reminder opens the panel on that job.
chrome.notifications.onClicked.addListener((notificationId) => {
  const applicationId = notificationId.split("|")[0];
  void chrome.notifications.clear(notificationId);
  void (async () => {
    await chrome.storage.local.set({ [OPEN_APPLICATION_KEY]: applicationId });
    try {
      const win = await chrome.windows.getLastFocused();
      if (win.id !== undefined) await chrome.sidePanel.open({ windowId: win.id });
    } catch {
      /* Chrome may refuse outside a click on the page; the job opens next time the panel does. */
    }
  })();
});
