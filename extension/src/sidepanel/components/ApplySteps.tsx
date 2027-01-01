import { Check, ClipboardList, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { copyText } from "../../lib/clipboard";
import type { ApplyStep, ApplyStepKind } from "../../lib/types";
import { Fold } from "./ui";

/** Letter steps first (they're done for you), then what to send, then the rest. */
const ORDER: ApplyStepKind[] = ["start_with", "include_phrase", "subject_line", "answer_questions", "attach", "video", "apply_via", "other"];

/** Steps ticked off, by index. Shared by the match and the letter, so nothing is ticked twice. */
export type StepsDone = Record<number, boolean>;
type ListProps = { steps: ApplyStep[]; done: StepsDone; onToggle: (i: number, checked: boolean) => void };

export const stepsLeft = (steps: ApplyStep[], done: StepsDone) => steps.filter((s, i) => !s.inLetter && !done[i]).length;

const inOrder = (steps: ApplyStep[]) => steps.map((s, i) => ({ s, i })).sort((a, b) => ORDER.indexOf(a.s.kind) - ORDER.indexOf(b.s.kind));

/** A "Copy" button for a step's exact words, which says "Copied" for a moment. */
function useCopyButton() {
  const [copied, setCopied] = useState<number | null>(null);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy(i: number, text: string) {
    await copyText(text);
    setCopied(i);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(null), 2000);
  }

  return (i: number, text: string) => (
    <button
      type="button"
      onClick={() => void copy(i, text)}
      className="-ml-1 inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-[10px] px-1 text-[13px] font-semibold text-ube-700 hover:bg-ube-50"
    >
      {copied === i ? <Check aria-hidden className="size-3.5 shrink-0" /> : <Copy aria-hidden className="size-3.5 shrink-0" />}
      <span className="truncate">{copied === i ? "Copied" : `Copy “${text}”`}</span>
    </button>
  );
}

/** The steps as a tight checklist. quotes: show the post's own words under each. */
export function ApplyChecklist({ steps, done, onToggle, quotes = false }: ListProps & { quotes?: boolean }) {
  const copyButton = useCopyButton();
  return (
    <ul className="mt-1">
      {inOrder(steps).map(({ s, i }) => (
        <li key={i}>
          {s.inLetter ? (
            <p className="flex items-start gap-2.5 py-2 text-[13px] leading-snug text-muted">
              <Check aria-hidden className="mt-px size-4 shrink-0 text-ok" />
              <span>
                {s.action} <span className="font-semibold text-ok">Your letter does this</span>
              </span>
            </p>
          ) : (
            <label className="flex cursor-pointer items-start gap-2.5 py-2 text-[13px] leading-snug">
              <input type="checkbox" checked={!!done[i]} onChange={(e) => onToggle(i, e.target.checked)} className="mt-px size-4 shrink-0 accent-ube-600" />
              <span className={done[i] ? "text-subtle line-through" : ""}>{s.action}</span>
            </label>
          )}
          {quotes && <p className="-mt-1 pb-2 pl-6.5 text-[12px] leading-snug text-subtle italic">&ldquo;{s.quote}&rdquo;</p>}
          {!s.inLetter && s.kind === "subject_line" && s.text && <div className="-mt-1 pl-6.5">{copyButton(i, s.text)}</div>}
        </li>
      ))}
    </ul>
  );
}

/**
 * What the post asks every applicant to do. Many employers hide one (a code
 * word, a subject line) to see who read the whole post, and skip everyone who
 * missed it. Words the letter must carry are written into it; the rest is a
 * checklist the user ticks off. Nothing is sent anywhere.
 */
export function ApplySteps(props: ListProps) {
  if (props.steps.length === 0) return null;
  const left = stepsLeft(props.steps, props.done);
  return (
    <Fold title="How to apply" icon={ClipboardList} summary={left ? `${left} to do` : "All done"} tone={left ? "warn" : "ok"}>
      <div className="p-3">
        <p className="text-[13px] leading-snug text-subtle">Many employers skip anyone who misses one of these. Your letter follows the ones about wording.</p>
        <ApplyChecklist {...props} quotes />
      </div>
    </Fold>
  );
}
