import { ChevronDown, ShieldAlert } from "lucide-react";
import type { ScamFlag } from "../../lib/scam";

/**
 * Warning signs of a job scam in the post. It says "signs of", quotes what it
 * found and why that matters, and never blocks: the user decides. Amber, as
 * every "check this before you go on" state in the panel is.
 *
 * Every sign and the advice stay in view; only the reason and quote fold.
 *
 * flush: drawn as a full-width band inside a card instead of a box of its own.
 */
export function ScamNotice({ flags, flush = false }: { flags: ScamFlag[]; flush?: boolean }) {
  if (flags.length === 0) return null;
  const serious = flags.some((f) => f.severity === "high");

  return (
    <section aria-labelledby="scam-h" className={`bg-warn-bg py-2.5 ${flush ? "border-y border-warn/20 px-4" : "rounded-xl border border-warn/30 px-4"}`}>
      <h2 id="scam-h" className="flex items-start gap-2 text-[15px] leading-snug font-semibold text-warn">
        <ShieldAlert aria-hidden className="mt-0.5 size-4.5 shrink-0" />
        {serious ? "This post has signs of a job scam" : "Check this post before you apply"}
      </h2>
      <ul className="mt-2 divide-y divide-warn/15 border-t border-warn/15">
        {flags.map((f) => (
          <li key={f.id}>
            <details className="group">
              <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 py-1.5 [&::-webkit-details-marker]:hidden">
                <span className="flex-1 text-[14px] leading-snug font-semibold text-ink">{f.title}</span>
                <span className="text-[12px] font-medium text-warn group-open:hidden">Why</span>
                <ChevronDown aria-hidden className="size-4 shrink-0 text-warn transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <div className="pb-2.5">
                <p className="text-[13px] leading-snug text-ink/80">{f.why}</p>
                <p className="mt-1 text-[13px] leading-snug text-warn italic">&ldquo;{f.quote}&rdquo;</p>
              </div>
            </details>
          </li>
        ))}
      </ul>
      <p className="border-t border-warn/15 pt-2.5 text-[13px] leading-snug font-medium text-warn">
        Never send money, PINs, passwords or your IDs to get a job. If it doesn&apos;t feel right, skip it and report the post to the job site.
      </p>
    </section>
  );
}
