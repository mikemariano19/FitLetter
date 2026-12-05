import { ChevronRight, CopyCheck } from "lucide-react";
import type { SimilarApplication } from "../../lib/types";
import { shortDate, statusMeta } from "../lib";

const headline = (s: SimilarApplication) => {
  const sent = s.status !== "drafted";
  switch (s.kind) {
    case "same_post":
      return sent ? "You already applied to this job" : "This job is already in your tracker";
    case "same_role":
      return sent ? "You already applied for this role" : "A letter for this role is already in your tracker";
    case "same_company":
      return s.company ? `You've applied to ${s.company} before` : "You've applied to this company before";
    case "similar_post":
      return "This looks like a job you already applied to";
  }
};

/**
 * Before applying again: the jobs in the tracker most like this one. Sending
 * the same application twice reads as spam to employers, and people who apply
 * everywhere lose track of where they've been.
 */
export function SimilarNotice({
  similar,
  onOpen,
  flush = false,
}: {
  similar: SimilarApplication[];
  onOpen: (applicationId: string) => void;
  /** Drawn as a full-width band inside a card instead of a box of its own. */
  flush?: boolean;
}) {
  if (similar.length === 0) return null;
  const top = similar[0];
  const strong = top.kind !== "same_company";

  return (
    <section
      aria-labelledby="similar-h"
      className={`px-4 py-3.5 ${flush ? "border-y" : "rounded-xl border"} ${strong ? "border-warn/30 bg-warn-bg" : "border-ube-200 bg-ube-50"}`}
    >
      <h2 id="similar-h" className={`flex items-start gap-2 text-[15px] leading-snug font-semibold ${strong ? "text-warn" : "text-ube-800"}`}>
        <CopyCheck aria-hidden className="mt-0.5 size-4.5 shrink-0" />
        {headline(top)}
      </h2>
      <ul className={`mt-2 divide-y border-y ${strong ? "divide-warn/15 border-warn/15" : "divide-ube-200 border-ube-200"}`}>
        {similar.map((s) => {
          const meta = statusMeta(s.status);
          return (
            <li key={s.applicationId}>
              <button
                type="button"
                onClick={() => onOpen(s.applicationId)}
                className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-[10px] px-2 py-2.5 text-left transition-colors duration-150 hover:bg-surface/60"
              >
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[14px] leading-snug font-semibold text-ink">{s.title}</span>
                  <span className="mt-1 flex min-w-0 items-center gap-2">
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[12px] font-semibold ${meta.badge}`}>{meta.label}</span>
                    <span className="truncate text-[13px] text-muted">
                      {s.appliedAt ? `Applied ${shortDate(s.appliedAt)}` : `Drafted ${shortDate(s.createdAt)}`}
                      {s.company && ` · ${s.company}`}
                    </span>
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" />
                <span className="sr-only">Open this application</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className={`pt-2.5 text-[13px] leading-snug ${strong ? "text-warn" : "text-ube-800"}`}>
        {strong
          ? "Sending the same application twice can look like spam to the employer. If you haven't heard back, a short follow-up usually works better than applying again."
          : "Applying for more than one role at the same company is fine. Keep it to the ones you really fit."}
      </p>
    </section>
  );
}
