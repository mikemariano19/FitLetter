import { Briefcase, ClipboardPaste, RefreshCw, Search } from "lucide-react";
import { SITE_NAMES, type ActiveJob } from "../../lib/job";
import type { Resume } from "../../lib/types";
import { Banner, Button, Card, SelectField } from "./ui";

/** Home's job area: the post in the active tab, or a way to paste one (FR-7, FR-8, NFR-8). */
export function JobPanel({
  active,
  usage,
  error,
  onCheck,
  onPaste,
  onRetry,
  resumes = [],
  resumeId = null,
  onResume,
}: {
  active: ActiveJob | null;
  usage: string | null;
  error: string | null;
  onCheck: () => void;
  onPaste: () => void;
  onRetry: () => void;
  /** FR-6: reviewed versions to choose from; the picker shows only when there are two or more. */
  resumes?: Resume[];
  resumeId?: string | null;
  onResume?: (id: string) => void;
}) {
  if (active?.status === "found") {
    const { job } = active;
    // Each site names these differently; show what it has, in a steady order.
    const facts = [
      job.company,
      job.location,
      job.meta["type of work"] ?? job.meta["work type"],
      job.meta["wage / salary"] ?? job.meta["salary"],
    ].filter(Boolean);
    return (
      <Card className="p-4">
        <p className="flex items-center gap-1.5 text-[13px] font-medium text-muted">
          <Briefcase aria-hidden className="size-4 text-ube-500" /> On this page · {SITE_NAMES[job.site]}
        </p>
        <h2 className="mt-1.5 text-[16px] leading-snug font-semibold text-balance">{job.title ?? "Untitled job post"}</h2>
        {facts.length > 0 && <p className="mt-1 text-[14px] text-muted">{facts.join(" · ")}</p>}
        {error && (
          <div className="mt-3">
            <Banner>{error}</Banner>
          </div>
        )}
        {resumes.length > 1 && onResume && (
          <SelectField label="Check it with" className="mt-4" value={resumeId ?? ""} onChange={(e) => onResume(e.target.value)}>
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
                {r.isDefault ? " (default)" : ""}
              </option>
            ))}
          </SelectField>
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
                Open a job on OnlineJobs.ph, JobStreet or LinkedIn and we'll read it for you. On other sites, paste the description.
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
