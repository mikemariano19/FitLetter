import { Check, Copy, Loader2, Lock, Pencil, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { copyText } from "../../lib/clipboard";
import { HUMANIZE_TOOLS, type HumanizeMode } from "../../lib/humanize";
import type { StepsDone } from "../components/ApplySteps";
import type { LetterEdits } from "../../lib/letter-edits";
import type { ApplyStep, Draft, ParsedResume, Tone } from "../../lib/types";
import { highlightRuns, sourceLabel } from "../lib";
import { LetterTools } from "../components/LetterTools";
import { ActionBar, Banner, Button, Card, Screen } from "../components/ui";

const TONES: { id: Tone; label: string }[] = [
  { id: "professional", label: "Professional" },
  { id: "friendly", label: "Friendly" },
  { id: "concise", label: "Concise" },
];
const toneLabel = (t: Tone) => TONES.find((x) => x.id === t)?.label ?? t;

const timeOf = (iso: string) =>
  new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });

/** Earlier letters for this job: "New version" adds one and keeps the rest, up to the plan's limit. */
function Versions({
  versions,
  current,
  keep,
  paid,
  busy,
  onPick,
}: {
  versions: Draft[];
  current: Draft | null;
  keep: number;
  paid: boolean;
  busy: boolean;
  onPick: (v: Draft) => void;
}) {
  if (versions.length < 2) return null;
  const oldestFirst = [...versions].reverse();
  const shown = current && versions.some((v) => v.id === current.id) ? current : null;
  const full = versions.length >= keep;
  const oldest = oldestFirst[0];

  return (
    <section aria-labelledby="versions-h">
      <h2 id="versions-h" className="sr-only">
        Versions
      </h2>
      <div role="radiogroup" aria-label="Letter version" className="flex flex-wrap items-center gap-1.5">
        {oldestFirst.map((v, i) => {
          const selected = shown?.id === v.id && !busy;
          const latest = i === oldestFirst.length - 1;
          return (
            <button
              key={v.id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-disabled={busy}
              aria-label={`Version ${v.version}${latest ? ", latest" : ""}, ${toneLabel(v.tone)}`}
              onClick={() => !busy && !selected && onPick(v)}
              title={`${toneLabel(v.tone)} · ${timeOf(v.createdAt)}`}
              className={`min-h-8 rounded-full border px-3 text-[13px] font-semibold tabular transition-[background-color,color,border-color] duration-150 ${
                selected ? "border-ube-600 bg-ube-600 text-white" : "border-line bg-surface text-muted hover:border-ube-200 hover:text-ink"
              } ${busy ? "opacity-60" : ""}`}
            >
              v{v.version}
              {latest && <span className={`ml-1.5 text-[12px] font-medium ${selected ? "text-ube-100" : "text-subtle"}`}>latest</span>}
            </button>
          );
        })}
      </div>
      {full && !busy && (
        <p className="mt-1.5 text-[13px] text-subtle">
          {paid ? `You keep ${keep} versions.` : `Free keeps ${keep} versions; Pro keeps 5.`} A new one replaces v{oldest.version}.
        </p>
      )}
    </section>
  );
}

/** FR-11 to FR-14: tone, highlighted resume phrases, inline edit, regenerate, copy. Never pastes into the site. */
export function DraftView({
  draft,
  letterEdits,
  versions,
  keep,
  paid,
  onPickVersion,
  resume,
  tones,
  tone,
  busy,
  streaming = "",
  checking = false,
  rules,
  onSaveRules,
  onSeeStandards,
  onHumanize,
  error,
  usage,
  onTone,
  onRegenerate,
  onCopied,
  tracker,
  onOpenTracker,
  onUpgrade,
  onMarkApplied,
  applySteps = [],
  stepsDone,
  onToggleStep,
}: {
  stepsDone: StepsDone;
  onToggleStep: (i: number, checked: boolean) => void;
  /** What the post asks every applicant to do: a last check before copying. */
  applySteps?: ApplyStep[];
  draft: Draft | null;
  /** The user's own changes, per version and saved on this computer, so switching or leaving never loses them. */
  letterEdits: LetterEdits;
  /** Saved letters for this job, newest first. */
  versions: Draft[];
  /** How many versions the plan keeps. */
  keep: number;
  paid: boolean;
  onPickVersion: (v: Draft) => void;
  resume: ParsedResume;
  tones: Tone[];
  tone: Tone;
  busy: boolean;
  /** NFR-1: the letter so far while it's being written. */
  streaming?: string;
  /** The letter is shown and is being reviewed and fixed in the background; Copy and Edit wait for the polished version. */
  checking?: boolean;
  /** "My letter rules" and a way to change them without leaving the letter. */
  rules: string;
  onSaveRules: (rules: string) => Promise<void>;
  /** Opens Settings at FitLetter's standards. */
  onSeeStandards: () => void;
  /** Rewrite the whole letter in one style; resolves with an error message or null. */
  onHumanize: (draftId: string, mode: HumanizeMode, text: string) => Promise<string | null>;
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
  const { edits, setEdit } = letterEdits;
  const text = draft ? (edits[draft.id] ?? draft.text) : "";
  const edited = !!draft && edits[draft.id] !== undefined;
  // Typed back to the original: nothing to keep.
  const setText = (value: string) => draft && setEdit(draft.id, value === draft.text ? null : value);
  /** Edits removed by "Restore original", per version, so it can be undone. */
  const [removedEdits, setRemovedEdits] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lockedNote, setLockedNote] = useState(false);
  const copyTimer = useRef<number>(undefined);
  /** The Humanize rewrite running ("h:<mode>"), or null. */
  const [working, setWorking] = useState<string | null>(null);
  const [humanizeError, setHumanizeError] = useState<string | null>(null);
  /** The letter before the last Humanize rewrite, per version, so Undo can bring it back. */
  const [beforeRewrite, setBeforeRewrite] = useState<Record<string, string>>({});
  /** A rewrite just finished: the bottom bar offers Undo until the letter is copied, edited or switched. */
  const [rewritten, setRewritten] = useState(false);

  useEffect(() => {
    setEditing(false);
    setCopied(false);
    setHumanizeError(null);
    setRewritten(false);
  }, [draft?.id]);

  async function humanize(mode: HumanizeMode) {
    if (!draft || working) return;
    const id = draft.id;
    const previous = text;
    setWorking(`h:${mode}`);
    setHumanizeError(null);
    setRewritten(false);
    const err = await onHumanize(id, mode, previous);
    setWorking(null);
    if (err) return setHumanizeError(err);
    setEditing(false);
    setEdit(id, null);
    setRemovedEdits(({ [id]: _, ...rest }) => rest);
    setBeforeRewrite((b) => ({ ...b, [id]: previous }));
    setRewritten(true);
  }

  /** Puts the earlier text back as a local edit; Copy uses it from there. */
  function undoRewrite() {
    if (!draft) return;
    const previous = beforeRewrite[draft.id];
    if (previous === undefined) return;
    setText(previous);
    setRewritten(false);
    setBeforeRewrite(({ [draft.id]: _, ...rest }) => rest);
  }

  function restoreOriginal() {
    if (!draft) return;
    setRemovedEdits((r) => ({ ...r, [draft.id]: text }));
    setEdit(draft.id, null);
    setEditing(false);
  }

  function bringEditsBack() {
    if (!draft) return;
    setText(removedEdits[draft.id]);
    setRemovedEdits(({ [draft.id]: _, ...rest }) => rest);
  }

  // While the letter is being polished, nothing can change or copy it: the polished version replaces it.
  const frozen = busy || checking || !!working;
  const rewritingAs = HUMANIZE_TOOLS.find((t) => working === `h:${t.id}`)?.label;
  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  async function copy() {
    await copyText(text);
    setCopied(true);
    setRewritten(false);
    onCopied(text);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
  }

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <Screen>
      <div className="px-4 pt-3 pb-2.5">
        <h1 className="text-[22px] leading-tight font-bold tracking-[-0.01em]">Your cover letter</h1>
        <div role="radiogroup" aria-label="Tone" className="mt-2 grid grid-cols-3 gap-1 rounded-[12px] bg-ube-50 p-1">
          {TONES.map((t) => {
            const locked = !tones.includes(t.id);
            const selected = tone === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-disabled={locked || frozen}
                onClick={() => {
                  if (frozen) return;
                  if (locked) return setLockedNote(true);
                  setLockedNote(false);
                  if (!selected) onTone(t.id);
                }}
                className={`flex min-h-9 items-center justify-center gap-1 rounded-[9px] text-[14px] font-semibold transition-[background-color,color,box-shadow] duration-150 ${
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
        <Versions versions={versions} current={draft} keep={keep} paid={paid} busy={frozen} onPick={onPickVersion} />
        {error && <Banner>{error}</Banner>}
        {draft?.warning && !busy && <Banner tone="warn">{draft.warning}</Banner>}

        {(busy || draft) && (
        <Card className="relative">
          {draft && !busy && (
            <LetterTools
              text={text}
              working={working}
              disabled={frozen}
              error={humanizeError}
              canUndo={beforeRewrite[draft.id] !== undefined}
              onRun={(mode) => void humanize(mode)}
              onUndo={undoRewrite}
              steps={applySteps}
              done={stepsDone}
              onToggleStep={onToggleStep}
              rules={rules}
              onSaveRules={onSaveRules}
              onSeeStandards={onSeeStandards}
            />
          )}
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
          ) : editing && !working ? (
            <textarea
              aria-label="Edit your letter"
              autoFocus
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                // Typing again replaces the edits that could have been brought back.
                if (draft) setRemovedEdits(({ [draft.id]: _, ...rest }) => rest);
              }}
              className="block min-h-[420px] w-full resize-y rounded-xl bg-surface p-4 text-[15px] leading-relaxed text-ink focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-ube-200"
            />
          ) : (
            // Dimmed during a Humanize rewrite: this text is about to be replaced.
            <div aria-busy={!!working} className={`p-4 text-[15px] leading-relaxed whitespace-pre-wrap transition-opacity duration-200 ${working ? "opacity-45" : ""}`}>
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
        </Card>
        )}

        {draft && !busy && (edited || removedEdits[draft.id] !== undefined) && (
          <p className="px-1 text-[13px] leading-snug text-muted">
            {edited ? "You edited this letter. " : "Original letter restored. "}
            <button
              type="button"
              disabled={frozen}
              onClick={edited ? restoreOriginal : bringEditsBack}
              className="relative font-semibold text-ube-700 underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-2 disabled:opacity-60"
            >
              {edited ? "Restore original" : "Bring my edits back"}
            </button>
          </p>
        )}
        {draft && !busy && (
          <p className="px-1 text-[13px] leading-snug text-subtle">
            <span className="tabular">{words} words.</span>
            {draft.sourcesUsed.length > 0 && (
              <> Built from {draft.sourcesUsed.map((s) => sourceLabel(resume, s)).join("; ")}. Highlighted phrases come straight from your resume.</>
            )}
          </p>
        )}
      </div>

      <ActionBar>
        <div className="flex gap-2">
          <Button variant="secondary" disabled={frozen} onClick={onRegenerate} aria-label="Write a new version" title="Write a new version">
            <RefreshCw aria-hidden className="size-4" />
            New
          </Button>
          <Button
            variant="secondary"
            disabled={frozen || !draft}
            onClick={() => {
              setEditing((e) => !e);
              setRewritten(false);
            }}
            aria-label={editing ? "Done editing" : "Edit your letter"}
          >
            {editing ? <Check aria-hidden className="size-4" /> : <Pencil aria-hidden className="size-4" />}
            {editing ? "Done" : "Edit"}
          </Button>
          <Button className="flex-1" disabled={frozen || !draft} onClick={() => void copy()}>
            {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
            {copied ? "Copied" : "Copy letter"}
          </Button>
        </div>
        <p className="mt-2 text-center text-[13px] text-subtle" aria-live="polite">
          {working ? (
            <span className="inline-flex items-center gap-1.5">
              <Loader2 aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" />
              Humanizing your letter{rewritingAs && `: ${rewritingAs}`}…
            </span>
          ) : checking ? (
            <span className="inline-flex items-center gap-1.5">
              <Loader2 aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" />
              Checking and polishing your letter…
            </span>
          ) : letterEdits.failed ? (
            <span className="text-warn">We couldn&apos;t save your edits. Copy the letter before you close this panel.</span>
          ) : editing ? (
            "Your edits save automatically on this computer."
          ) : rewritten ? (
            <>
              Letter rewritten.{" "}
              <button
                type="button"
                onClick={undoRewrite}
                className="relative font-semibold text-ube-700 underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-3"
              >
                Undo
              </button>
            </>
          ) : tracker === "saved" || tracker === "marking" ? (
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
