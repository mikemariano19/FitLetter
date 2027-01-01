import { BellRing, CalendarDays, ChevronRight, List } from "lucide-react";
import { useState } from "react";
import { daysSince, eventTitle, followUpsDue, upcomingEvents, whenLabel } from "../../lib/reminders";
import type { Application, ApplicationStatus } from "../../lib/types";
import { Banner, Button, Card, Screen, ScreenHeading } from "../components/ui";
import { shortDate, STATUSES, statusMeta } from "../lib";
import { CalendarView } from "./Calendar";

const siteNames: Record<NonNullable<Application["job"]>["site"], string> = {
  onlinejobs: "OnlineJobs.ph",
  linkedin: "LinkedIn",
  jobstreet: "JobStreet",
  pasted: "Pasted",
};

/** FR-17, FR-18: every job the user drafted a letter for, filterable by status. */
export function Tracker({
  applications,
  limit,
  error,
  onOpen,
  onRetry,
  onUpgrade,
  onFollowedUp,
}: {
  applications: Application[] | null;
  limit: number | null;
  error: string | null;
  onOpen: (a: Application) => void;
  onRetry: () => void;
  onUpgrade: () => void;
  /** The user sent a follow-up: remind again in two weeks. */
  onFollowedUp: (a: Application) => Promise<void>;
}) {
  const [filter, setFilter] = useState<ApplicationStatus | "all">("all");
  const [mode, setMode] = useState<"list" | "calendar">("list");
  const rows = applications ?? [];
  const count = (s: ApplicationStatus) => rows.filter((a) => a.status === s).length;
  const shown = filter === "all" ? rows : rows.filter((a) => a.status === filter);
  const full = limit !== null && rows.length >= limit;

  return (
    <Screen>
      <ScreenHeading title="Your applications">{rows.length === 0 && "Every letter you copy lands here. Update each job as you hear back."}</ScreenHeading>

      {!error && rows.length > 0 && (
        <div role="group" aria-label="View" className="mx-4 mb-3 grid grid-cols-2 gap-1 rounded-xl bg-ube-50 p-1">
          {([
            { id: "list", label: "List", Icon: List },
            { id: "calendar", label: "Calendar", Icon: CalendarDays },
          ] as const).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => setMode(id)}
              className={`flex min-h-9 items-center justify-center gap-1.5 rounded-[10px] text-[14px] font-semibold transition-colors duration-150 ${
                mode === id ? "border border-ube-200 bg-surface text-ube-800" : "border border-transparent text-muted hover:text-ink"
              }`}
            >
              <Icon aria-hidden className="size-4" />
              {label}
            </button>
          ))}
        </div>
      )}

      {!error && rows.length > 0 && mode === "calendar" && <CalendarView applications={rows} onOpen={onOpen} />}

      {error && (
        <div className="flex flex-col gap-3 px-4 pb-6">
          <Banner>{error}</Banner>
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}

      {!error && applications === null && (
        <div className="flex flex-col gap-2 px-4" role="status" aria-label="Loading your applications">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-17 animate-pulse rounded-xl bg-ube-50 motion-reduce:animate-none" />
          ))}
        </div>
      )}

      {!error && applications !== null && rows.length === 0 && (
        <div className="px-4 pb-6">
          <Card className="px-4 py-6 text-center">
            <h2 className="text-[16px] font-semibold">No applications yet</h2>
            <p className="mx-auto mt-1 max-w-[30ch] text-[14px] text-muted text-pretty">
              When you copy a cover letter, its job shows up here so you can keep track.
            </p>
          </Card>
        </div>
      )}

      {!error && rows.length > 0 && mode === "list" && (
        <>
          <Attention applications={rows} onOpen={onOpen} onFollowedUp={onFollowedUp} />
          <div role="group" aria-label="Filter by status" className="flex gap-1.5 overflow-x-auto px-4 pb-2 scrollbar-none">
            {[{ id: "all" as const, label: "All", n: rows.length }, ...STATUSES.map((s) => ({ id: s.id, label: s.label, n: count(s.id) }))].map((f) => {
              const on = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFilter(f.id)}
                  className="group flex min-h-9 shrink-0 items-center rounded-full focus-visible:outline-offset-0"
                >
                  <span
                    className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-[14px] font-medium transition-colors duration-150 ${
                      on ? "border-ube-300 bg-ube-100 text-ube-800" : "border-line bg-surface text-muted group-hover:border-ube-300 group-hover:text-ink"
                    }`}
                  >
                    {f.label}
                    <span className={`tabular text-[13px] ${on ? "text-ube-700" : "text-subtle"}`}>{f.n}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 px-4 pb-6">
            {shown.length === 0 ? (
              <p className="py-6 text-center text-[14px] text-muted">No jobs marked {statusMeta(filter as ApplicationStatus).label} yet.</p>
            ) : (
              <Card className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {shown.map((a) => {
                    const meta = statusMeta(a.status);
                    const sub = a.job?.company ?? (a.job ? siteNames[a.job.site] : null);
                    return (
                      <li key={a.id}>
                        <button
                          type="button"
                          onClick={() => onOpen(a)}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left transition-colors duration-150 hover:bg-ube-50 focus-visible:bg-ube-50"
                          title={a.job?.title ?? undefined}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-1 text-[14px] leading-snug font-semibold">{a.job?.title ?? "Job post removed"}</span>
                            <span className="mt-1 flex min-w-0 items-center gap-2">
                              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[12px] font-semibold ${meta.badge}`}>{meta.label}</span>
                              <span className="truncate text-[13px] text-muted">
                                {a.appliedAt ? `Applied ${shortDate(a.appliedAt)}` : `Drafted ${shortDate(a.createdAt)}`}
                                {sub && ` · ${sub}`}
                              </span>
                            </span>
                          </span>
                          <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}

            {limit !== null &&
              (full ? (
                <Banner tone="warn">
                  Your tracker is full: Free keeps {limit} jobs. Remove one you're done with, or{" "}
                  <button type="button" onClick={onUpgrade} className="font-semibold underline underline-offset-2">
                    go Pro for unlimited
                  </button>
                  .
                </Banner>
              ) : (
                <p className="tabular text-center text-[13px] text-subtle">
                  {rows.length} of {limit} free tracker spots used
                </p>
              ))}
          </div>
        </>
      )}
    </Screen>
  );
}

/** Follow-ups that have come due, and dates in the next week: the things people forget when they apply everywhere. */
function Attention({
  applications,
  onOpen,
  onFollowedUp,
}: {
  applications: Application[];
  onOpen: (a: Application) => void;
  onFollowedUp: (a: Application) => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const due = followUpsDue(applications);
  const soon = upcomingEvents(applications, new Date(), 7);
  if (due.length === 0 && soon.length === 0) return null;

  const title = (a: Application) => [a.job?.title ?? "Job post removed", a.job?.company].filter(Boolean).join(" · ");

  return (
    <div className="flex flex-col gap-3 px-4 pb-4">
      {due.length > 0 && (
        <section aria-labelledby="due-h" className="rounded-xl border border-warn/30 bg-warn-bg">
          <h2 id="due-h" className="flex items-center gap-2 px-3 pt-2.5 text-[14px] font-semibold text-warn">
            <BellRing aria-hidden className="size-4.5" />
            Needs a follow-up
          </h2>
          {failed && (
            <div className="px-4 pt-2">
              <Banner>We couldn't save that. Please try again.</Banner>
            </div>
          )}
          <ul className="mt-2 divide-y divide-warn/15 border-t border-warn/15 px-3">
            {due.map((a) => (
              <li key={a.id} className="py-2">
                <button type="button" onClick={() => onOpen(a)} className="block w-full text-left">
                  <span className="line-clamp-1 text-[14px] leading-snug font-semibold">{title(a)}</span>
                  <span className="mt-0.5 block text-[13px] text-muted">
                    {a.followedUpAt
                      ? `You followed up ${daysSince(a.followedUpAt)} days ago. Still no reply.`
                      : `Applied ${daysSince(a.appliedAt ?? a.createdAt)} days ago. No reply yet.`}
                  </span>
                </button>
                <div className="mt-1.5 flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={busy === a.id}
                    onClick={async () => {
                      setBusy(a.id);
                      setFailed(false);
                      try {
                        await onFollowedUp(a);
                      } catch {
                        setFailed(true);
                      } finally {
                        setBusy(null);
                      }
                    }}
                  >
                    I followed up
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => onOpen(a)}>
                    Update status
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {soon.length > 0 && (
        <section aria-labelledby="soon-h">
          <h2 id="soon-h" className="px-1 text-[14px] font-semibold">
            Coming up
          </h2>
          <Card className="mt-1.5 overflow-hidden">
            <ul className="divide-y divide-line">
              {soon.map(({ application: a, event: e }) => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(a)}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left transition-colors duration-150 hover:bg-ube-50 focus-visible:bg-ube-50"
                  >
                    <CalendarDays aria-hidden className="size-4.5 shrink-0 text-ube-600" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold">
                        {eventTitle(e)} · <span className="text-ube-700">{whenLabel(e)}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[13px] text-muted">{title(a)}</span>
                    </span>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}
    </div>
  );
}
