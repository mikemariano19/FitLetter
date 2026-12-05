import { BellRing, CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { useMemo, useState } from "react";
import { eventTitle, manilaDay, timeOf } from "../../lib/reminders";
import type { Application, ApplicationEvent } from "../../lib/types";
import { Card, IconButton } from "../components/ui";

type DayItem =
  | { type: "event"; application: Application; event: ApplicationEvent }
  | { type: "followUp"; application: Application };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "2026-12" → the month's days, padded to whole weeks (Sunday first). */
function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array(first.getUTCDay()).fill(null);
  for (let d = 1; d <= days; d++) cells.push(`${month}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  return cells;
}

const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};
const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-PH", { month: "long", year: "numeric", timeZone: "UTC" });
const longDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

/** Calendar: interviews and other dates from the tracker, plus the days follow-ups come due. */
export function CalendarView({ applications, onOpen }: { applications: Application[]; onOpen: (a: Application) => void }) {
  const today = manilaDay(Date.now());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);

  const byDay = useMemo(() => {
    const map = new Map<string, DayItem[]>();
    const add = (day: string, item: DayItem) => map.set(day, [...(map.get(day) ?? []), item]);
    for (const a of applications) {
      for (const e of a.events ?? []) add(manilaDay(e.at), { type: "event", application: a, event: e });
      if (a.status === "applied" && a.followUpAt) add(manilaDay(a.followUpAt), { type: "followUp", application: a });
    }
    for (const items of map.values())
      items.sort((x, y) => (x.type === "event" ? Date.parse(x.event.at) : 0) - (y.type === "event" ? Date.parse(y.event.at) : 0));
    return map;
  }, [applications]);

  const items = byDay.get(selected) ?? [];
  const hasDates = applications.some((a) => (a.events ?? []).length > 0);

  return (
    <div className="flex flex-col gap-3 px-4 pb-6">
      <Card className="p-2">
        <div className="flex items-center justify-between">
          <IconButton label="Previous month" onClick={() => setMonth((m) => shiftMonth(m, -1))}>
            <ChevronLeft aria-hidden className="size-5" />
          </IconButton>
          <h2 className="text-[15px] font-semibold" aria-live="polite">
            {monthName(month)}
          </h2>
          <IconButton label="Next month" onClick={() => setMonth((m) => shiftMonth(m, 1))}>
            <ChevronRight aria-hidden className="size-5" />
          </IconButton>
        </div>
        <div className="mt-1 grid grid-cols-7 text-center">
          {WEEKDAYS.map((d) => (
            <span key={d} className="pb-1 text-[12px] font-medium text-subtle" aria-hidden>
              {d}
            </span>
          ))}
          {monthGrid(month).map((day, i) => {
            if (!day) return <span key={`pad-${i}`} />;
            const list = byDay.get(day) ?? [];
            const events = list.filter((x) => x.type === "event").length;
            const followUps = list.length - events;
            const on = day === selected;
            const isToday = day === today;
            const parts = [longDay(day), events ? `${events} ${events === 1 ? "date" : "dates"}` : "", followUps ? `${followUps} follow-up` : ""];
            return (
              <button
                key={day}
                type="button"
                aria-pressed={on}
                aria-label={parts.filter(Boolean).join(", ")}
                onClick={() => setSelected(day)}
                className="group grid min-h-11 place-items-center rounded-[10px] focus-visible:outline-offset-0"
              >
                <span
                  className={`tabular grid size-9 place-items-center rounded-full text-[14px] transition-colors duration-150 ${
                    on
                      ? "bg-ube-600 font-semibold text-white"
                      : isToday
                        ? "font-semibold text-ube-700 ring-1 ring-ube-300 group-hover:bg-ube-50"
                        : "text-ink group-hover:bg-ube-50"
                  }`}
                >
                  {Number(day.slice(8))}
                </span>
                <span className="-mt-1 flex h-1.5 gap-0.5" aria-hidden>
                  {events > 0 && <span className="size-1.5 rounded-full bg-ube-600" />}
                  {followUps > 0 && <span className="size-1.5 rounded-full bg-warn" />}
                </span>
              </button>
            );
          })}
        </div>
        <p className="flex gap-4 border-t border-line px-2 pt-2 pb-1 text-[12px] text-muted" aria-hidden>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-ube-600" /> Interview or date
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-warn" /> Follow-up due
          </span>
        </p>
      </Card>

      <section aria-labelledby="day-h">
        <h2 id="day-h" className="px-1 text-[15px] font-semibold">
          {selected === today ? "Today" : longDay(selected)}
        </h2>
        {items.length === 0 ? (
          <p className="mt-1 px-1 text-[14px] text-muted">
            {hasDates ? "Nothing on this day." : "No dates yet. Open a job in your list and add its interview date."}
          </p>
        ) : (
          <Card className="mt-2 overflow-hidden">
            <ul className="divide-y divide-line">
              {items.map((it) => (
                <li key={it.type === "event" ? it.event.id : `fu-${it.application.id}`}>
                  <button
                    type="button"
                    onClick={() => onOpen(it.application)}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-ube-50 focus-visible:bg-ube-50"
                  >
                    {it.type === "event" ? (
                      <CalendarDays aria-hidden className="mt-[3px] size-4.5 shrink-0 text-ube-600" />
                    ) : (
                      <BellRing aria-hidden className="mt-px size-4.5 shrink-0 text-warn" />
                    )}
                    <span className="min-w-0 flex-1">
                      {it.type === "event" && (
                        <span className="tabular mb-1 inline-flex h-6 items-center gap-1 rounded-md bg-ube-600 px-2 text-[13px] font-semibold text-white">
                          <Clock aria-hidden className="size-3.5" />
                          {/* Trim the line box to the capitals so the text sits in the true middle of the chip. */}
                          <span className="leading-none [text-box:trim-both_cap_alphabetic]">{it.event.allDay ? "All day" : timeOf(it.event.at)}</span>
                        </span>
                      )}
                      <span className="block text-[14px] leading-snug font-semibold">
                        {it.type === "event" ? eventTitle(it.event) : "Follow up if no reply"}
                      </span>
                      <span className="mt-0.5 line-clamp-2 text-[13px] text-muted">
                        {[it.application.job?.title ?? "Job post removed", it.application.job?.company].filter(Boolean).join(" · ")}
                      </span>
                      {it.type === "event" && it.event.kind !== "other" && it.event.note && <span className="mt-1 block text-[13px] text-ink">{it.event.note}</span>}
                    </span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 self-center text-subtle" />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>
    </div>
  );
}
