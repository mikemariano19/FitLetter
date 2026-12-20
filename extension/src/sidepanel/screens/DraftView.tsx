import { Check, ChevronDown, ListChecks, Copy, Loader2, Lock, Pencil, RefreshCw, Undo2, Wand2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { aiTells, HUMANIZE_TOOLS, type HumanizeMode } from "../../lib/humanize";
import type { ApplyStep, Draft, ParsedResume, Tone } from "../../lib/types";
import { ApplySteps } from "../components/ApplySteps";
import { highlightRuns, sourceLabel } from "../lib";
import { countRules, LetterRules } from "../components/LetterRules";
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
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="versions-h" className="text-[13px] font-medium text-muted">
          Versions
        </h2>
        {shown && !busy && (
          <p className="truncate text-[13px] text-subtle">
            {toneLabel(shown.tone)} · {timeOf(shown.createdAt)}
          </p>
        )}
      </div>
      <div role="radiogroup" aria-label="Letter version" className="mt-1.5 flex flex-wrap gap-1.5">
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
              className={`min-h-9 rounded-full border px-3.5 text-[14px] font-semibold tabular transition-[background-color,color,border-color] duration-150 ${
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

/** One-tap rewrites of the whole letter, a free check for AI-sounding words, and Undo for the last rewrite. */
function Humanize({
  text,
  working,
  error,
  canUndo,
  onRun,
  onUndo,
}: {
  text: string;
  /** "h:<mode>" while a rewrite runs, or another action's id. */
  working: string | null;
  error: string | null;
  canUndo: boolean;
  onRun: (mode: HumanizeMode) => void;
  onUndo: () => void;
}) {
  const { words, flatRhythm } = aiTells(text);
  const flagged = words.length > 0 || flatRhythm;

  return (
    <Card>
      <div className="flex min-h-11 items-center gap-2 px-3 py-2 text-[14px] font-semibold">
        <Wand2 aria-hidden className="size-4 shrink-0 text-ube-600" />
        <span className="flex-1">Humanize</span>
        {canUndo && (
          <Button variant="ghost" size="sm" disabled={!!working} onClick={onUndo} className="-my-1 -mr-2 shrink-0">
            <Undo2 aria-hidden className="size-3.5" />
            Undo
          </Button>
        )}
      </div>
      <p className="border-t border-line px-3 py-2 text-[13px] leading-snug" role="status" aria-live="polite">
        {flagged ? (
          <span className="text-warn">
            {words.length > 0 && <>Sounds AI-written: {words.map((w) => `“${w}”`).join(", ")}. </>}
            {flatRhythm && "Every sentence is about the same length. "}
            Try Sound natural.
          </span>
        ) : (
          <span className="text-subtle">No AI-sounding words found. Rewrite it in another style if you like.</span>
        )}
      </p>
      {error && (
        <p role="alert" className="border-t border-line px-3 py-2 text-[13px] text-bad">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-1.5 border-t border-line p-2">
        {HUMANIZE_TOOLS.map((t) => (
          <Button
            key={t.id}
            variant="secondary"
            size="sm"
            loading={working === `h:${t.id}`}
            disabled={!!working}
            onClick={() => onRun(t.id)}
            title={t.hint}
            aria-label={`${t.label}: ${t.hint}`}
            className="justify-start"
          >
            {t.label}
          </Button>
        ))}
      </div>
    </Card>
  );
}

/** FR-11 to FR-14: tone, highlighted resume phrases, inline edit, regenerate, copy. Never pastes into the site. */
export function DraftView({
  draft,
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
}: {
  /** What the post asks every applicant to do: a last check before copying. */
  applySteps?: ApplyStep[];
  draft: Draft | null;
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
  // Edits are kept per version, so switching versions never loses them.
  const [edits, setEdits] = useState<Record<string, string>>({});
  const text = draft ? (edits[draft.id] ?? draft.text) : "";
  const setText = (value: string) => draft && setEdits((e) => ({ ...e, [draft.id]: value }));
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lockedNote, setLockedNote] = useState(false);
  const copyTimer = useRef<number>(undefined);
  /** The Humanize rewrite running ("h:<mode>"), or null. */
  const [working, setWorking] = useState<string | null>(null);
  const [humanizeError, setHumanizeError] = useState<string | null>(null);
  /** The letter before the last Humanize rewrite, per version, so Undo can bring it back. */
  const [beforeRewrite, setBeforeRewrite] = useState<Record<string, string>>({});

  useEffect(() => {
    setEditing(false);
    setCopied(false);
    setHumanizeError(null);
  }, [draft?.id]);

  async function humanize(mode: HumanizeMode) {
    if (!draft || working) return;
    const id = draft.id;
    const previous = text;
    setWorking(`h:${mode}`);
    setHumanizeError(null);
    const err = await onHumanize(id, mode, previous);
    setWorking(null);
    if (err) return setHumanizeError(err);
    setEditing(false);
    setEdits(({ [id]: _, ...rest }) => rest);
    setBeforeRewrite((b) => ({ ...b, [id]: previous }));
  }

  /** Puts the earlier text back as a local edit; Copy uses it from there. */
  function undoRewrite() {
    if (!draft) return;
    const previous = beforeRewrite[draft.id];
    if (previous === undefined) return;
    setText(previous);
    setBeforeRewrite(({ [draft.id]: _, ...rest }) => rest);
  }

  // While the letter is being polished, nothing can change or copy it: the polished version replaces it.
  const frozen = busy || checking || !!working;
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
              <Button variant="ghost" disabled={frozen} onClick={() => setEditing((e) => !e)}>
                {editing ? <Check aria-hidden className="size-4" /> : <Pencil aria-hidden className="size-4" />}
                {editing ? "Done editing" : "Edit"}
              </Button>
            </div>
          )}
        </Card>
        )}

        {draft && !busy && <ApplySteps steps={applySteps} compact />}

        {draft && !busy && !checking && (
          <Humanize
            text={text}
            working={working}
            error={humanizeError}
            canUndo={beforeRewrite[draft.id] !== undefined}
            onRun={(mode) => void humanize(mode)}
            onUndo={undoRewrite}
          />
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

        {draft && !busy && (
          <details className="group rounded-xl border border-line bg-surface">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-[14px] font-semibold [&::-webkit-details-marker]:hidden">
              <ListChecks aria-hidden className="size-4 shrink-0 text-ube-600" />
              <span className="flex-1">Your letter rules</span>
              <span className="text-[13px] font-medium text-subtle">{countRules(rules) ? `${countRules(rules)} set` : "None yet"}</span>
              <ChevronDown aria-hidden className="size-4 text-subtle transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <div className="border-t border-line p-3">
              <LetterRules rules={rules} onSave={onSaveRules} note="New versions follow them." />
            </div>
          </details>
        )}
      </div>

      <ActionBar>
        <div className="flex gap-2">
          <Button variant="secondary" disabled={frozen} onClick={onRegenerate} aria-label="Write a new version">
            <RefreshCw aria-hidden className="size-4" />
            New version
          </Button>
          <Button className="flex-1" disabled={frozen || !draft} onClick={() => void copy()}>
            {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
            {copied ? "Copied" : "Copy letter"}
          </Button>
        </div>
        <p className="mt-2 text-center text-[13px] text-subtle" aria-live="polite">
          {checking ? (
            <span className="inline-flex items-center gap-1.5">
              <Loader2 aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" />
              Checking and polishing your letter…
            </span>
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
