import { AtSign, Check, CircleHelp, ClipboardList, Copy, Link2, Mail, Paperclip, Quote, Video } from "lucide-react";
import { useEffect, useRef, useState, type ComponentType } from "react";
import type { ApplyStep, ApplyStepKind } from "../../lib/types";
import { Card } from "./ui";

const ICONS: Record<ApplyStepKind, ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  include_phrase: Quote,
  start_with: Quote,
  subject_line: Mail,
  attach: Paperclip,
  video: Video,
  answer_questions: CircleHelp,
  apply_via: Link2,
  other: AtSign,
};

/** Letter steps first (they're done for you), then what to send, then the rest. */
const ORDER: ApplyStepKind[] = ["start_with", "include_phrase", "subject_line", "answer_questions", "attach", "video", "apply_via", "other"];

/**
 * What the post asks every applicant to do. Many employers hide one (a code
 * word, a subject line) to see who read the whole post, and skip everyone who
 * missed it. Words the letter must carry are written into it; the rest is a
 * checklist the user ticks off. Nothing is sent anywhere.
 *
 * compact: the short version above the letter, with no quotes.
 */
export function ApplySteps({ steps, compact = false }: { steps: ApplyStep[]; compact?: boolean }) {
  const [done, setDone] = useState<Record<number, boolean>>({});
  const [copied, setCopied] = useState<number | null>(null);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (steps.length === 0) return null;

  const sorted = steps.map((s, i) => ({ s, i })).sort((a, b) => ORDER.indexOf(a.s.kind) - ORDER.indexOf(b.s.kind));
  const toDo = steps.filter((s) => !s.inLetter).length;

  async function copy(i: number, text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(i);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(null), 2000);
  }

  return (
    <Card>
      <h2 className="flex items-start gap-2 px-4 pt-3.5 text-[15px] leading-snug font-semibold">
        <ClipboardList aria-hidden className="mt-0.5 size-4.5 shrink-0 text-ube-600" />
        <span className="flex-1">{compact ? "Before you send it" : "How this employer wants you to apply"}</span>
      </h2>
      <p className="px-4 pt-0.5 pb-2.5 pl-10.5 text-[13px] leading-snug text-muted">
        {compact
          ? toDo
            ? "The post asks every applicant to do these. Many employers skip anyone who misses one."
            : "Your letter already follows the post's instructions."
          : "Many employers skip anyone who misses one of these. Your letter will follow the ones about wording."}
      </p>
      <ul className="border-t border-line">
        {sorted.map(({ s, i }) => {
          const Icon = ICONS[s.kind];
          return (
            <li key={i} className="flex gap-3 border-t border-line px-4 py-3 first:border-t-0">
              <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-ube-600" />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] leading-snug font-medium">{s.action}</p>
                {!compact && <p className="mt-1 text-[13px] leading-snug text-muted italic">&ldquo;{s.quote}&rdquo;</p>}
                {s.inLetter ? (
                  <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-ok-bg px-2 py-0.5 text-[12px] font-semibold text-ok">
                    <Check aria-hidden className="size-3" />
                    Your letter does this
                  </p>
                ) : (
                  <div className="mt-1 flex flex-wrap items-center gap-x-3">
                    {s.kind === "subject_line" && s.text && (
                      <button
                        type="button"
                        onClick={() => void copy(i, s.text!)}
                        className="-ml-1 inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-[10px] px-1 text-[13px] font-semibold text-ube-700 hover:bg-ube-50"
                      >
                        {copied === i ? <Check aria-hidden className="size-3.5 shrink-0" /> : <Copy aria-hidden className="size-3.5 shrink-0" />}
                        <span className="truncate">{copied === i ? "Copied" : `Copy “${s.text}”`}</span>
                      </button>
                    )}
                    <label className="-ml-1 inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-[10px] px-1 text-[13px] font-medium text-muted">
                      <input
                        type="checkbox"
                        checked={!!done[i]}
                        onChange={(e) => setDone((d) => ({ ...d, [i]: e.target.checked }))}
                        className="size-4 accent-ube-600"
                      />
                      Done
                    </label>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
