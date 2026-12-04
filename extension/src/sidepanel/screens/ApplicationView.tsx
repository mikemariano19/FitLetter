import { Check, Copy, ExternalLink } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Application, ApplicationStatus } from "../../lib/types";
import { Banner, Button, Card, Screen, TextArea } from "../components/ui";
import { shortDate, STATUSES } from "../lib";

/** FR-17: change status, keep notes, and get back to the letter that was sent. */
export function ApplicationView({
  application,
  letterText,
  error,
  onStatus,
  onSaveNotes,
  onRemove,
}: {
  application: Application;
  /** null while it loads */
  letterText: string | null;
  error: string | null;
  onStatus: (s: ApplicationStatus) => Promise<void>;
  onSaveNotes: (notes: string) => Promise<void>;
  onRemove: () => Promise<void>;
}) {
  const [notes, setNotes] = useState(application.notes);
  const [savingNotes, setSavingNotes] = useState(false);
  const [saved, setSaved] = useState<"status" | "notes" | null>(null);
  const [showLetter, setShowLetter] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const flash = (what: "status" | "notes") => {
    setSaved(what);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSaved(null), 2000);
  };

  async function pick(s: ApplicationStatus) {
    if (s === application.status) return;
    try {
      await onStatus(s);
      flash("status");
    } catch {
      /* the parent shows the error */
    }
  }

  async function saveNotes() {
    setSavingNotes(true);
    try {
      await onSaveNotes(notes);
      flash("notes");
    } catch {
      /* the parent shows the error */
    } finally {
      setSavingNotes(false);
    }
  }

  async function copy() {
    if (!letterText) return;
    await navigator.clipboard.writeText(letterText);
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  }

  const job = application.job;
  const sub = [job?.company, job?.location].filter(Boolean).join(" · ");
  const dirty = notes !== application.notes;

  return (
    <Screen>
      <div className="px-4 pt-5 pb-4">
        <h1 className="text-[22px] leading-tight font-bold tracking-[-0.01em] text-balance">{job?.title ?? "Job post removed"}</h1>
        {sub && <p className="mt-1.5 text-[15px] text-muted">{sub}</p>}
        {job?.url && (
          <a
            href={job.url}
            target="_blank"
            rel="noreferrer"
            className="-ml-1 mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-[10px] px-1 text-[15px] font-semibold text-ube-700 underline-offset-4 hover:underline"
          >
            Open the job post
            <ExternalLink aria-hidden className="size-4" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        )}
      </div>

      <div className="flex flex-col gap-6 px-4 pb-6">
        {error && <Banner>{error}</Banner>}

        <section aria-labelledby="status-h">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="status-h" className="text-[16px] font-semibold">
              Status
            </h2>
            <span className="text-[13px] text-ok" aria-live="polite">
              {saved === "status" && "Saved"}
            </span>
          </div>
          <div role="radiogroup" aria-labelledby="status-h" className="mt-2 flex flex-wrap gap-2">
            {STATUSES.map((s) => {
              const on = application.status === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => void pick(s.id)}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-[15px] font-medium transition-colors duration-150 ${
                    on ? "border-ube-300 bg-ube-100 font-semibold text-ube-800" : "border-line bg-white text-ink hover:border-ube-300 hover:bg-ube-50"
                  }`}
                >
                  {on && <Check aria-hidden className="size-4" />}
                  {s.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[13px] text-subtle">
            {application.appliedAt ? `Applied ${shortDate(application.appliedAt)}. ` : ""}
            Letter drafted {shortDate(application.createdAt)}.
          </p>
        </section>

        <section>
          <TextArea
            label="Notes"
            hint="Who you talked to, interview dates, anything to remember."
            value={notes}
            maxLength={2000}
            onChange={(e) => setNotes(e.target.value)}
          />
          <div className="mt-2 flex items-center justify-end gap-3">
            <span className="text-[13px] text-ok" aria-live="polite">
              {saved === "notes" && !dirty && "Notes saved"}
            </span>
            {dirty && (
              <Button variant="secondary" loading={savingNotes} onClick={() => void saveNotes()}>
                Save notes
              </Button>
            )}
          </div>
        </section>

        <section aria-labelledby="letter-h">
          <h2 id="letter-h" className="text-[16px] font-semibold">
            The letter you copied
          </h2>
          <Card className="mt-2">
            {letterText === null ? (
              <div className="flex flex-col gap-2.5 p-4" role="status" aria-label="Loading your letter">
                {[95, 100, 70].map((w) => (
                  <span key={w} className="h-3 animate-pulse rounded bg-ube-100 motion-reduce:animate-none" style={{ width: `${w}%` }} />
                ))}
              </div>
            ) : (
              <>
                <div className="p-4">
                  <p className={`text-[15px] leading-relaxed whitespace-pre-wrap ${showLetter ? "" : "line-clamp-5"}`}>{letterText}</p>
                </div>
                <div className="flex items-center justify-between border-t border-line px-2 py-1">
                  <Button variant="ghost" className="min-h-10 px-3 text-[14px]" aria-expanded={showLetter} onClick={() => setShowLetter((v) => !v)}>
                    {showLetter ? "Show less" : "Show full letter"}
                  </Button>
                  <Button variant="ghost" className="min-h-10 px-3 text-[14px]" onClick={() => void copy()}>
                    {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
                    {copied ? "Copied" : "Copy again"}
                  </Button>
                </div>
              </>
            )}
          </Card>
        </section>

        <section className="mt-4 border-t border-line pt-4">
          {!confirming ? (
            <Button variant="ghost" className="-ml-3 text-bad hover:bg-bad-bg" onClick={() => setConfirming(true)}>
              Remove from tracker
            </Button>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-[14px] text-muted">Remove this job from your tracker? Your notes go with it. The match and letter stay saved.</p>
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={() => setConfirming(false)}>
                  Keep it
                </Button>
                <Button
                  variant="danger"
                  className="flex-1"
                  loading={removing}
                  onClick={async () => {
                    setRemoving(true);
                    try {
                      await onRemove();
                    } catch {
                      setRemoving(false);
                    }
                  }}
                >
                  Remove
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </Screen>
  );
}
