import { Briefcase, ClipboardPaste, RefreshCw, Search } from "lucide-react";
import { useMemo } from "react";
import { floatingTab } from "../../lib/floating";
import { siteName, type ActiveJob } from "../../lib/job";
import type { Resume, SimilarApplication } from "../../lib/types";
import { scamFlags } from "../../lib/scam";
import { ScamNotice } from "./ScamNotice";
import { SimilarNotice } from "./SimilarNotice";
import { Banner, Button, Card, SelectField } from "./ui";

/** Home's job area: the post in the active tab, or a way to paste one (FR-7, FR-8, NFR-8). */
export function JobPanel({
  active,
  usage,
  error,
  onCheck,
  onPaste,
  onUseGuess,
  onRetry,
  resumes = [],
  resumeId = null,
  onResume,
  similar = [],
  onOpenSimilar,
}: {
  active: ActiveJob | null;
  usage: string | null;
  error: string | null;
  onCheck: () => void;
  onPaste: () => void;
  /** Opens the text found on another site, to check before it's used. */
  onUseGuess: () => void;
  onRetry: () => void;
  /** FR-6: reviewed versions to choose from; the picker shows only when there are two or more. */
  resumes?: Resume[];
  resumeId?: string | null;
  onResume?: (id: string) => void;
  /** Tracked jobs like this one, shown before a check is spent on it. */
  similar?: SimilarApplication[];
  onOpenSimilar?: (applicationId: string) => void;
}) {
  // Scam signs depend only on the post's text: work them out once per post, not on every render.
  const flags = useMemo(() => (active?.status === "found" ? scamFlags(active.job) : []), [active]);
  if (active?.status === "found") {
    const { job } = active;
    // Each site names these differently; show what it has, in a steady order.
    const facts = [
      siteName(job),
      job.company,
      job.location,
      job.meta["type of work"] ?? job.meta["work type"],
      job.meta["wage / salary"] ?? job.meta["salary"],
    ].filter(Boolean);
    return (
      <Card className="p-3.5">
        <h2 className="flex items-start gap-2 text-[15px] leading-snug font-semibold text-balance">
          <Briefcase aria-hidden className="mt-0.5 size-4 shrink-0 text-ube-500" />
          <span>
            <span className="sr-only">Job on this page: </span>
            {job.title ?? "Untitled job post"}
          </span>
        </h2>
        <p className="mt-0.5 pl-6 text-[13px] text-muted">{facts.join(" · ")}</p>
        {/* Warnings run edge to edge inside the card: a band, not a box within a box. */}
        {(flags.length > 0 || (similar.length > 0 && onOpenSimilar)) && (
          <div className="-mx-3.5 mt-2.5 flex flex-col">
            <ScamNotice flags={flags} flush />
            {onOpenSimilar && <SimilarNotice similar={similar} onOpen={onOpenSimilar} flush />}
          </div>
        )}
        {error && (
          <div className="mt-3">
            <Banner>{error}</Banner>
          </div>
        )}
        {resumes.length > 1 && onResume && (
          <SelectField label="Check it with" className="mt-3" value={resumeId ?? ""} onChange={(e) => onResume(e.target.value)}>
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
                {r.isDefault ? " (default)" : ""}
              </option>
            ))}
          </SelectField>
        )}
        <Button block className="mt-3" onClick={onCheck}>
          Check my fit
        </Button>
        {usage && <p className="mt-1.5 text-center text-[13px] text-subtle">{usage}</p>}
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
          ) : active?.status === "guess" ? (
            <>
              <h2 className="text-[16px] font-semibold">Is this the job?</h2>
              <p className="mt-1 text-[14px] text-muted">
                <span className="font-medium text-ink">{active.guess.title ?? "Untitled job post"}</span> on {siteName({ site: "other", url: active.guess.url })}. Check the text we
                found before we use it.
              </p>
            </>
          ) : active?.status === "no-job" ? (
            <>
              <h2 className="text-[16px] font-semibold">No job post found here</h2>
              <p className="mt-1 text-[14px] text-muted">If there's a job on this page, open its full post and try again, or paste the description.</p>
            </>
          ) : (
            <>
              <h2 className="text-[16px] font-semibold">Open a job post</h2>
              <p className="mt-1 text-[14px] text-muted">
                {floatingTab !== null
                  ? "Open a job on this site and we'll read it for you, or paste the description."
                  : "We read jobs on OnlineJobs.ph, JobStreet and LinkedIn for you. On other sites, open the job and click the FitLetter icon in Chrome's toolbar."}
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
        {active?.status === "guess" && (
          <Button className="flex-1" onClick={onUseGuess}>
            Check the text
          </Button>
        )}
        <Button variant="secondary" className="flex-1" onClick={onPaste}>
          <ClipboardPaste aria-hidden className="size-4" />
          Paste a job
        </Button>
        {(active?.status === "supported-unreadable" || active?.status === "no-job") && (
          <Button variant="ghost" className="flex-1" onClick={onRetry}>
            <RefreshCw aria-hidden className="size-4" />
            Try again
          </Button>
        )}
      </div>
    </Card>
  );
}
