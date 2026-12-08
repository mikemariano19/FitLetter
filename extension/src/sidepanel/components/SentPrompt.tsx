import { Send } from "lucide-react";
import { useState } from "react";
import type { Application } from "../../lib/types";
import { shortDate } from "../lib";
import { Button } from "./ui";

export type SentAnswer = "yes" | "later" | "never";

/**
 * "Did you send it?" Copying a letter isn't applying, and follow-up reminders
 * only start once a job is marked Applied. One job at a time, oldest first.
 */
export function SentPrompt({ pending, onAnswer }: { pending: Application[]; onAnswer: (a: Application, answer: SentAnswer) => Promise<void> }) {
  const [busy, setBusy] = useState<SentAnswer | null>(null);
  const [failed, setFailed] = useState(false);
  const a = pending[0];
  if (!a) return null;
  const job = [a.job?.title ?? "this job", a.job?.company].filter(Boolean).join(" at ");

  async function answer(ans: SentAnswer) {
    setBusy(ans);
    setFailed(false);
    try {
      await onAnswer(a, ans);
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="sent-h" className="rounded-xl border border-ube-200 bg-ube-50 px-3.5 py-3">
      <div className="flex items-start justify-between gap-3">
        <h2 id="sent-h" className="flex items-start gap-2 text-[14px] leading-snug font-semibold text-ube-800">
          <Send aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <span>
            Did you apply to <span className="text-ink">{job}</span>?
          </span>
        </h2>
        {pending.length > 1 && <span className="tabular shrink-0 pt-0.5 text-[12px] font-medium text-ube-700">1 of {pending.length}</span>}
      </div>
      <p className="mt-0.5 pl-5.5 text-[13px] leading-snug text-muted">
        Copied {shortDate(a.updatedAt)}. Mark it applied and we'll remind you to follow up.
      </p>
      {failed && <p className="mt-1.5 pl-5.5 text-[13px] font-medium text-bad" role="alert">We couldn't save that. Please try again.</p>}
      <div className="mt-2.5 flex items-center gap-2 pl-5.5">
        <Button size="sm" loading={busy === "yes"} disabled={!!busy} onClick={() => void answer("yes")}>
          Yes, I applied
        </Button>
        <Button size="sm" variant="secondary" loading={busy === "later"} disabled={!!busy} onClick={() => void answer("later")}>
          Not yet
        </Button>
        <button
          type="button"
          disabled={!!busy}
          onClick={() => void answer("never")}
          className="ml-auto min-h-8 px-1 text-[13px] font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          Stop asking
        </button>
      </div>
    </section>
  );
}
