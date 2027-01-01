import { ChevronDown, ShieldCheck } from "lucide-react";
import { useEffect, useRef } from "react";

/**
 * FitLetter's standards, on for every letter. The writer and the review use the
 * same list (backend job-ai.ts STANDARDS): keep the two in step.
 */
const MUST_HAVES = [
  "A greeting to the hiring manager by name if the post gives it",
  "The exact job title and the company's name, early",
  "An opening hook: your most relevant work, named",
  "Why this employer: one detail from their job post, tied to your work",
  "Proof of their top 2 or 3 must-haves, one fact each",
  "Each fact framed by what it does for them",
  "A result or number, when your resume has one",
  "At most one gap, said honestly",
  "A close that asks for a next step",
  "Your name, and your portfolio link if you have one",
];
const DOS = ["Tailor every sentence to this role and company", "Focus on their needs: what you can do for them"];
const DONTS = [
  "Retell your resume in paragraphs or copy its lines",
  "Use a one-size-fits-all letter or leave another company's name in it",
];

function List({ title, items, ordered = false }: { title: string; items: string[]; ordered?: boolean }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <div>
      <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
      <Tag className={`mt-1 space-y-0.5 pl-5 text-[13px] leading-snug text-muted ${ordered ? "list-decimal" : "list-disc"}`}>
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </Tag>
    </div>
  );
}

/** Read-only: what every letter follows before your own rules. The review checks these too. */
export function Standards({ show = false }: { /** Opened from the letter's link: start open, in view. */ show?: boolean }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!show || !ref.current) return;
    ref.current.open = true;
    ref.current.scrollIntoView({ block: "start" });
    ref.current.querySelector("summary")?.focus({ preventScroll: true });
  }, [show]);

  return (
    <details ref={ref} className="group mt-3 scroll-mt-24 rounded-lg bg-ube-50">
      <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 px-3 text-[13px] font-semibold text-ube-800 [&::-webkit-details-marker]:hidden">
        <ShieldCheck aria-hidden className="size-4 shrink-0" />
        <span className="flex-1">Always on: FitLetter's standards</span>
        <ChevronDown aria-hidden className="size-4 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="flex flex-col gap-3 px-3 pt-1 pb-3">
        <List title="Every letter has" items={MUST_HAVES} ordered />
        <List title="Do" items={DOS} />
        <List title="Don't" items={DONTS} />
        <p className="text-[13px] text-subtle">The review checks these on every letter. Your own rules come on top.</p>
      </div>
    </details>
  );
}
