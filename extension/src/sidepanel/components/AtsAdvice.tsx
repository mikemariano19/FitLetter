import { ChevronDown, FileWarning } from "lucide-react";
import type { AtsCheck } from "../../lib/types";

/**
 * Shown after a resume is read, only when applicant tracking systems may misread
 * the file: what is wrong and how to fix it in the resume itself.
 */
export function AtsAdvice({ ats }: { ats: AtsCheck | null | undefined }) {
  if (!ats || ats.friendly || ats.issues.length === 0) return null;
  return (
    <details open className="group rounded-xl bg-warn-bg text-warn">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-[15px] font-semibold [&::-webkit-details-marker]:hidden">
        <FileWarning aria-hidden className="size-5 shrink-0" />
        <span className="flex-1">Make your resume ATS friendly</span>
        <span className="tabular rounded-full bg-surface/60 px-2 py-0.5 text-[13px]">{ats.issues.length}</span>
        <ChevronDown aria-hidden className="size-4 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="flex flex-col gap-3 px-4 pt-0 pb-4">
        <p className="text-[14px] leading-snug">
          Many employers screen resumes with applicant tracking systems (ATS). These may misread parts of your file:
        </p>
        <ol className="flex flex-col gap-2.5">
          {ats.issues.map((issue, i) => (
            <li key={i} className="rounded-lg bg-surface px-3 py-2.5 text-[14px] leading-snug">
              <p className="font-semibold text-ink">{issue.problem}</p>
              <p className="mt-0.5 text-muted">{issue.fix}</p>
            </li>
          ))}
        </ol>
        <p className="text-[13px] leading-snug">
          Make these changes in your resume file (Word or Google Docs), save it as a new PDF, and upload it again. FitLetter still works
          with this one.
        </p>
      </div>
    </details>
  );
}
