import type { Application, ApplicationEvent, ApplicationEventKind } from "./types";

/**
 * Follow-up reminders and upcoming dates, worked out from the tracker. Shared
 * by the side panel and the background worker, so both agree on what is due.
 * Everything is in Manila time: FitLetter's users and job posts are there.
 */

export const DAY = 86_400_000;
const MANILA_OFFSET = 8 * 3_600_000; // UTC+8, no daylight saving
/** All-day dates are stored at this hour, Manila time. */
export const ALL_DAY_HOUR = 9;

/** chrome.storage.local key: false when the user turned reminders off in Settings. */
export const NOTIFY_KEY = "notifyReminders";
/** chrome.storage.local key: an application to open when the panel next opens (from a notification). */
export const OPEN_APPLICATION_KEY = "openApplication";

export const EVENT_KINDS: { id: ApplicationEventKind; label: string }[] = [
  { id: "interview", label: "Interview" },
  { id: "assessment", label: "Test or assessment" },
  { id: "follow_up", label: "Follow up" },
  { id: "other", label: "Other" },
];
export const eventLabel = (k: ApplicationEventKind) => EVENT_KINDS.find((x) => x.id === k)?.label ?? "Date";
/** What to call a date in a list: its type, or for "Other" the user's own note. */
export const eventTitle = (e: Pick<ApplicationEvent, "kind" | "note">) =>
  e.kind === "other" && e.note ? (e.note.length > 60 ? `${e.note.slice(0, 57)}…` : e.note) : eventLabel(e.kind);

/** "2026-12-09" for an instant, as the day it falls on in Manila. */
export function manilaDay(at: string | number | Date): string {
  return new Date(new Date(at).getTime() + MANILA_OFFSET).toISOString().slice(0, 10);
}

/** The instant for a Manila date and optional "HH:MM" time. */
export function fromManila(day: string, time: string | null): string {
  const [h, m] = time ? time.split(":").map(Number) : [ALL_DAY_HOUR, 0];
  const [y, mo, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, d, h, m) - MANILA_OFFSET).toISOString();
}

/** Days from today to that day, Manila time: 0 today, 1 tomorrow, -1 yesterday. */
export function daysFromToday(at: string | number | Date, now = new Date()): number {
  return Math.round((Date.parse(manilaDay(at)) - Date.parse(manilaDay(now))) / DAY);
}

/** "9:00 PM", Manila time. */
export function timeOf(at: string): string {
  return new Date(at).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });
}

/** "Today", "Tomorrow", "Tue, Dec 9". */
export function dayName(at: string | number | Date, now = new Date()): string {
  const n = daysFromToday(at, now);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  return new Date(at).toLocaleDateString("en-PH", { weekday: "short", month: "short", day: "numeric", timeZone: "Asia/Manila" });
}

/** "Today, 9:00 PM" or "Tue, Dec 9 (all day)". */
export function whenLabel(e: Pick<ApplicationEvent, "at" | "allDay">, now = new Date()): string {
  return e.allDay ? dayName(e.at, now) : `${dayName(e.at, now)}, ${timeOf(e.at)}`;
}

/** Applied, no reply yet, and the reminder date has come. */
export function followUpsDue(apps: Application[], now = new Date()): Application[] {
  return apps
    .filter((a) => a.status === "applied" && a.followUpAt && Date.parse(a.followUpAt) <= now.getTime())
    .sort((a, b) => Date.parse(a.followUpAt!) - Date.parse(b.followUpAt!));
}

export interface UpcomingEvent {
  application: Application;
  event: ApplicationEvent;
}

/** Dates from today on, soonest first, for jobs still in play. */
export function upcomingEvents(apps: Application[], now = new Date(), withinDays = 14): UpcomingEvent[] {
  const out: UpcomingEvent[] = [];
  for (const a of apps) {
    if (a.status === "rejected") continue;
    for (const e of a.events ?? []) {
      const n = daysFromToday(e.at, now);
      const past = e.allDay ? n < 0 : Date.parse(e.at) < now.getTime() - 2 * 3_600_000;
      if (!past && n <= withinDays) out.push({ application: a, event: e });
    }
  }
  return out.sort((x, y) => Date.parse(x.event.at) - Date.parse(y.event.at));
}

/** What the tracker icon's dot and the toolbar badge count: follow-ups due, dates today or tomorrow, letters not yet confirmed as sent. */
export function attentionCount(apps: Application[], now = new Date()): number {
  return followUpsDue(apps, now).length + upcomingEvents(apps, now, 1).length + awaitingConfirm(apps, now).length;
}

/** Days since the user applied, for "Applied 15 days ago". */
export function daysSince(at: string, now = new Date()): number {
  return Math.max(0, -daysFromToday(at, now));
}

/** For a sentence: "today at 9:00 PM", "tomorrow", "on Tue, Dec 9 at 9:00 PM". */
export function whenPhrase(e: Pick<ApplicationEvent, "at" | "allDay">, now = new Date()): string {
  const n = daysFromToday(e.at, now);
  const day = n === 0 ? "today" : n === 1 ? "tomorrow" : `on ${dayName(e.at, now)}`;
  return e.allDay ? day : `${day} at ${timeOf(e.at)}`;
}

/** Ask the background worker to refresh the toolbar badge after the tracker or the setting changes. */
export function pingReminders(): void {
  try {
    void chrome.runtime.sendMessage({ type: "FITLETTER_REMINDERS_CHANGED" }).catch(() => undefined);
  } catch {
    /* no worker (the UI preview): nothing to refresh */
  }
}

/** Letters copied a little while ago whose jobs are still at Drafted: ask whether they were sent. Oldest first. */
export function awaitingConfirm(apps: Application[], now = new Date()): Application[] {
  return apps
    .filter((a) => a.status === "drafted" && a.confirmAt && Date.parse(a.confirmAt) <= now.getTime())
    .sort((a, b) => Date.parse(a.confirmAt!) - Date.parse(b.confirmAt!));
}
