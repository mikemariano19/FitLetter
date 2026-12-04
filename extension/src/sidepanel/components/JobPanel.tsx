import { Briefcase, ClipboardPaste, RefreshCw, Search } from "lucide-react";
import type { ActiveJob } from "../../lib/job";
import { Banner, Button, Card } from "./ui";

const siteNames = { onlinejobs: "OnlineJobs.ph", linkedin: "LinkedIn", jobstreet: "JobStreet" } as const;

/** Home's job area: the post in the active tab, or a way to paste one (FR-7, FR-8, NFR-8). */
export function JobPanel({
  active,
  usage,
  error,
  onCheck,
  onPaste,
  onRetry,
}: {
  active: ActiveJob | null;
  usage: string | null;
  error: string | null;
  onCheck: () => void;
  onPaste: () => void;
  onRetry: () => void;
}) {
  if (active?.status === "found") {
    const { job } = active;
    const facts = [job.company, job.meta["type of work"], job.meta["wage / salary"]].filter(Boolean);
    return (
      <Card className="p-4">
        <p className="flex items-center gap-1.5 text-[13px] font-medium text-muted">
          <Briefcase aria-hidden className="size-4 text-ube-500" /> On this page · {siteNames[job.site]}
        </p>
        <h2 className="mt-1.5 text-[16px] leading-snug font-semibold text-balance">{job.title ?? "Untitled job post"}</h2>
        {facts.length > 0 && <p className="mt-1 text-[14px] text-muted">{facts.join(" · ")}</p>}
        {error && (
          <div className="mt-3">
            <Banner>{error}</Banner>
          </div>
        )}
        <Button block className="mt-4" onClick={onCheck}>
          Check my fit
        </Button>
        {usage && <p className="mt-2 text-center text-[13px] text-subtle">{usage}</p>}
      </Card>
    );
  }

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-ube-50 text-ube-600">
          <Search aria-hidden className="size-5" />
        </span>
        <div>
          {active?.status === "supported-unreadable" ? (
            <>
              <h2 className="text-[16px] font-semibold">We couldn't read this post</h2>
              <p className="mt-1 text-[14px] text-muted">Reload the page and try again, or paste the job description instead.</p>
            </>
          ) : (
            <>
              <h2 className="text-[16px] font-semibold">Open a job post</h2>
              <p className="mt-1 text-[14px] text-muted">
                Go to a job on OnlineJobs.ph with this panel open and we'll read it for you. On other sites, paste the description.
              </p>
            </>
          )}
        </div>
      </div>
      {error && (
        <div className="mt-3">
          <Banner>{error}</Banner>
        </div>
      )}
      <div className="mt-4 flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={onPaste}>
          <ClipboardPaste aria-hidden className="size-4" />
          Paste a job
        </Button>
        {active?.status === "supported-unreadable" && (
          <Button variant="ghost" className="flex-1" onClick={onRetry}>
            <RefreshCw aria-hidden className="size-4" />
            Try again
          </Button>
        )}
      </div>
    </Card>
  );
}
