import { Check, Copy, Lock, Pencil, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Draft, ParsedResume, Tone } from "../../lib/types";
import { highlightRuns, sourceLabel } from "../lib";
import { ActionBar, Banner, Button, Card, Screen } from "../components/ui";

const TONES: { id: Tone; label: string }[] = [
  { id: "professional", label: "Professional" },
  { id: "friendly", label: "Friendly" },
  { id: "concise", label: "Concise" },
];

/** FR-11 to FR-14: tone, highlighted resume phrases, inline edit, regenerate, copy. Never pastes into the site. */
export function DraftView({
  draft,
  resume,
  tones,
  tone,
  busy,
  streaming = "",
  error,
  usage,
  onTone,
  onRegenerate,
  onCopied,
  tracker,
  onOpenTracker,
  onUpgrade,
  onMarkApplied,
}: {
  draft: Draft | null;
  resume: ParsedResume;
  tones: Tone[];
  tone: Tone;
  busy: boolean;
  /** NFR-1: the letter so far while it's being written. */
  streaming?: string;
  error: string | null;
  usage: string | null;
  onTone: (t: Tone) => void;
  onRegenerate: () => void;
  /** FR-16: copying saves the job to the tracker. */
  onCopied: (text: string) => void;
  tracker: "saving" | "saved" | "marking" | "applied" | "full" | "error" | null;
  /** Already sent it? Mark the saved job Applied straight away. */
  onMarkApplied: () => void;
  onOpenTracker: () => void;
  onUpgrade: () => void;
}) {
  const [text, setText] = useState(draft?.text ?? "");
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lockedNote, setLockedNote] = useState(false);
  const copyTimer = useRef<number>(undefined);

  useEffect(() => {
    setText(draft?.text ?? "");
    setEditing(false);
  }, [draft?.id, draft?.text]);
  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    onCopied(text);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
  }

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <Screen>
      <div className="px-4 pt-5 pb-3">
        <h1 className="text-[22px] leading-tight font-bold tracking-[-0.01em]">Your cover letter</h1>
        <div role="radiogroup" aria-label="Tone" className="mt-3 grid grid-cols-3 gap-1 rounded-[12px] bg-ube-50 p-1">
          {TONES.map((t) => {
            const locked = !tones.includes(t.id);
            const selected = tone === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-disabled={locked || busy}
                onClick={() => {
                  if (busy) return;
                  if (locked) return setLockedNote(true);
                  setLockedNote(false);
                  if (!selected) onTone(t.id);
                }}
                className={`flex min-h-11 items-center justify-center gap-1 rounded-[9px] text-[14px] font-semibold transition-[background-color,color,box-shadow] duration-150 ${
                  selected ? "border border-ube-200 bg-surface text-ube-800" : locked ? "border border-transparent text-subtle" : "border border-transparent text-muted hover:text-ink"
                }`}
              >
                {locked && <Lock aria-hidden className="size-3.5" />}
                {t.label}
              </button>
            );
          })}
        </div>
        {lockedNote && (
          <div className="mt-3">
            <Banner tone="info">
              Friendly and Concise tones come with Pro. Your free letters use the Professional tone.{" "}
              <button type="button" onClick={onUpgrade} className="font-semibold underline underline-offset-2">
                See Pro plans
              </button>
            </Banner>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 px-4 pb-6">
        {error && <Banner>{error}</Banner>}
        {draft?.warning && !busy && <Banner tone="warn">{draft.warning}</Banner>}

        {(busy || draft) && (
        <Card className="relative">
          {busy && streaming ? (
            // Screen readers hear "Writing your letter" once, not every word as it arrives.
            <div className="p-4 text-[15px] leading-relaxed whitespace-pre-wrap" aria-busy="true">
              <span className="sr-only" role="status">
                Writing your letter
              </span>
              <span aria-hidden>
                {streaming}
                <span className="ml-0.5 inline-block h-[1.1em] w-[2px] translate-y-[3px] animate-pulse bg-ube-500 motion-reduce:animate-none" />
              </span>
            </div>
          ) : busy || !draft ? (
            <div className="flex flex-col gap-2.5 p-4" role="status" aria-label="Writing your letter">
              {[92, 100, 85, 97, 60, 0, 95, 88, 100, 40].map((w, i) =>
                w ? (
                  <span key={i} className="h-3 animate-pulse rounded bg-ube-100 motion-reduce:animate-none" style={{ width: `${w}%` }} />
                ) : (
                  <span key={i} className="h-2" />
                ),
              )}
              <span className="mt-2 text-[13px] text-subtle">Writing from your resume…</span>
            </div>
          ) : editing ? (
            <textarea
              aria-label="Edit your letter"
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="block min-h-[420px] w-full resize-y rounded-xl bg-surface p-4 text-[15px] leading-relaxed text-ink focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-ube-200"
            />
          ) : (
            <div className="p-4 text-[15px] leading-relaxed whitespace-pre-wrap">
              {highlightRuns(text, draft.highlights).map((r, i) =>
                r.source ? (
                  <mark key={i} title={`From ${sourceLabel(resume, r.source)}`} className="rounded-[3px] bg-ube-100 px-0.5 text-ink">
                    {r.text}
                  </mark>
                ) : (
                  <span key={i}>{r.text}</span>
                ),
              )}
            </div>
          )}
          {draft && !busy && (
            <div className="flex items-center justify-between border-t border-line px-2 py-1">
              <span className="tabular px-2 text-[13px] text-subtle">{words} words</span>
              <Button variant="ghost" className="min-h-11 px-3 text-[14px]" onClick={() => setEditing((e) => !e)}>
                {editing ? <Check aria-hidden className="size-4" /> : <Pencil aria-hidden className="size-4" />}
                {editing ? "Done editing" : "Edit"}
              </Button>
            </div>
          )}
        </Card>
        )}

        {draft && !busy && draft.sourcesUsed.length > 0 && (
          <section>
            <h2 className="text-[13px] font-medium text-muted">Built from these parts of your resume</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {draft.sourcesUsed.map((s) => (
                <li key={s} className="rounded-full border border-ube-200 bg-ube-50 px-3 py-1 text-[13px] text-ube-800">
                  {sourceLabel(resume, s)}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[13px] text-subtle">Highlighted phrases come straight from your resume.</p>
          </section>
        )}
      </div>

      <ActionBar>
        <div className="flex gap-2">
          <Button variant="secondary" disabled={busy} onClick={onRegenerate} aria-label="Write a new version">
            <RefreshCw aria-hidden className="size-4" />
            New version
          </Button>
          <Button className="flex-1" disabled={busy || !draft} onClick={() => void copy()}>
            {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
            {copied ? "Copied" : "Copy letter"}
          </Button>
        </div>
        <p className="mt-2 text-center text-[13px] text-subtle" aria-live="polite">
          {tracker === "saved" || tracker === "marking" ? (
            <>
              Saved to your tracker. Sent it already?{" "}
              <button
                type="button"
                disabled={tracker === "marking"}
                onClick={onMarkApplied}
                className="relative font-semibold text-ube-700 underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-3 disabled:opacity-60"
              >
                {tracker === "marking" ? "Saving…" : "Mark as applied"}
              </button>
            </>
          ) : tracker === "applied" ? (
            <>
              Marked as applied. We&apos;ll remind you to follow up in 2 weeks.{" "}
              <button type="button" onClick={onOpenTracker} className="relative font-semibold text-ube-700 underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-3">
                View
              </button>
            </>
          ) : tracker === "full" ? (
            <>
              Copied. Your tracker is full, so this job wasn&apos;t saved.{" "}
              <button type="button" onClick={onUpgrade} className="relative font-semibold text-ube-700 underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-3">
                See Pro
              </button>
            </>
          ) : tracker === "error" ? (
            "Copied. We couldn’t save it to your tracker this time."
          ) : copied ? (
            "Paste it into the job site yourself. We never submit for you."
          ) : (
            (usage ?? "Paste it into the job site yourself. We never submit for you.")
          )}
        </p>
      </ActionBar>
    </Screen>
  );
}
