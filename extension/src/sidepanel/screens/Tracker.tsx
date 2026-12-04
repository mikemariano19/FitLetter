import { ChevronRight } from "lucide-react";
import { useState } from "react";
import type { Application, ApplicationStatus } from "../../lib/types";
import { Banner, Button, Card, Screen, ScreenHeading } from "../components/ui";
import { shortDate, STATUSES, statusMeta } from "../lib";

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
}: {
  applications: Application[] | null;
  limit: number | null;
  error: string | null;
  onOpen: (a: Application) => void;
  onRetry: () => void;
  onUpgrade: () => void;
}) {
  const [filter, setFilter] = useState<ApplicationStatus | "all">("all");
  const rows = applications ?? [];
  const count = (s: ApplicationStatus) => rows.filter((a) => a.status === s).length;
  const shown = filter === "all" ? rows : rows.filter((a) => a.status === filter);
  const full = limit !== null && rows.length >= limit;

  return (
    <Screen>
      <ScreenHeading title="Your applications">Every letter you copy lands here. Update each job as you hear back.</ScreenHeading>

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

      {!error && rows.length > 0 && (
        <>
          <div role="group" aria-label="Filter by status" className="flex gap-1.5 overflow-x-auto px-4 pb-2 scrollbar-none">
            {[{ id: "all" as const, label: "All", n: rows.length }, ...STATUSES.map((s) => ({ id: s.id, label: s.label, n: count(s.id) }))].map((f) => {
              const on = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFilter(f.id)}
                  className="group flex min-h-11 shrink-0 items-center rounded-full focus-visible:outline-offset-0"
                >
                  <span
                    className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-[14px] font-medium transition-colors duration-150 ${
                      on ? "border-ube-300 bg-ube-100 text-ube-800" : "border-line bg-white text-muted group-hover:border-ube-300 group-hover:text-ink"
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
                          className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-ube-50 focus-visible:bg-ube-50"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-2 text-[15px] leading-snug font-semibold">{a.job?.title ?? "Job post removed"}</span>
                            <span className="mt-1.5 flex min-w-0 items-center gap-2">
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
