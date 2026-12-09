import { AlertTriangle, Check, ChevronDown, CircleCheck, ListChecks, Copy, Loader2, Lock, Pencil, RefreshCw, RotateCcw, Sparkles, Wand2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Draft, ParsedResume, ReviewNote, Tone } from "../../lib/types";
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

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What to fix before sending. Each note can be fixed by AI; "Check again" reviews the letter as it is now. */
function LetterReview({
  review,
  stale,
  working,
  error,
  onFix,
  onRecheck,
}: {
  review: ReviewNote[] | null;
  /** The letter changed since this review (edited by hand, or a note was fixed). */
  stale: boolean;
  /** A note id being fixed, "recheck", or null. */
  working: string | null;
  error: string | null;
  onFix: (noteId: string) => void;
  onRecheck: () => void;
}) {
  const open = review?.filter((n) => !n.fixed) ?? [];
  const must = open.filter((n) => n.severity === "must").length;
  const should = open.length - must;

  const recheck = (label: string) => (
    <Button variant="ghost" size="sm" loading={working === "recheck"} disabled={!!working} onClick={onRecheck} className="-my-1 -mr-2 shrink-0">
      {working !== "recheck" && <RotateCcw aria-hidden className="size-3.5" />}
      {label}
    </Button>
  );

  let heading;
  if (!review) {
    heading = (
      <>
        <Sparkles aria-hidden className="size-4 shrink-0 text-ube-600" />
        <span className="flex-1">Not checked yet</span>
        {recheck("Check it")}
      </>
    );
  } else {
    heading = (
      <>
        {must ? (
          <AlertTriangle aria-hidden className="size-4 shrink-0 text-warn" />
        ) : (
          <CircleCheck aria-hidden className="size-4 shrink-0 text-ok" />
        )}
        <span className="flex-1">
          {must
            ? `Fix ${plural(must, "thing", "things")} before sending`
            : should
              ? `Ready to send · ${plural(should, "way", "ways")} to make it stronger`
              : "Ready to send"}
        </span>
        {stale && recheck("Check again")}
      </>
    );
  }

  return (
    <Card>
      <div className="flex min-h-11 items-center gap-2 px-3 py-2 text-[14px] font-semibold" role="status" aria-live="polite">
        {heading}
      </div>
      {error && (
        <p role="alert" className="border-t border-line px-3 py-2 text-[13px] text-bad">
          {error}
        </p>
      )}
      {review && review.length > 0 && (
        <ul className="border-t border-line">
          {review.map((n) => (
            <li key={n.id} className="flex gap-2.5 border-b border-line px-3 py-2.5 last:border-b-0">
              <span
                aria-hidden
                className={`mt-1.75 size-1.5 shrink-0 rounded-full ${n.fixed ? "bg-line" : n.severity === "must" ? "bg-warn" : "bg-ube-500"}`}
              />
              <div className="min-w-0 flex-1">
                <p className={`text-[14px] leading-snug ${n.fixed ? "text-subtle" : "text-ink"}`}>
                  <span className="sr-only">{n.fixed ? "Fixed: " : n.severity === "must" ? "Fix before sending: " : "Suggestion: "}</span>
                  {n.note}
                </p>
                {n.quote && !n.fixed && <p className="mt-1 line-clamp-2 text-[13px] text-subtle italic">“{n.quote}”</p>}
              </div>
              {n.fixed ? (
                <span className="flex shrink-0 items-center gap-1 self-start text-[13px] font-medium text-ok">
                  <Check aria-hidden className="size-3.5" />
                  Fixed
                </span>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0 self-start"
                  loading={working === n.id}
                  disabled={!!working}
                  onClick={() => onFix(n.id)}
                  aria-label={`Fix: ${n.note}`}
                >
                  {working !== n.id && <Wand2 aria-hidden className="size-3.5" />}
                  Fix
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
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
  onFix,
  onRecheck,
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
  /** The letter is written and being reviewed. */
  checking?: boolean;
  /** "My letter rules" and a way to change them without leaving the letter. */
  rules: string;
  onSaveRules: (rules: string) => Promise<void>;
  /** Fix one review note in this text; resolves with an error message or null. */
  onFix: (draftId: string, noteId: string, text: string) => Promise<string | null>;
  /** Review the letter as it is now; resolves with an error message or null. */
  onRecheck: (draftId: string, text: string) => Promise<string | null>;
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
  /** A review note being fixed, "recheck", or null. */
  const [working, setWorking] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    setEditing(false);
    setCopied(false);
    setReviewError(null);
  }, [draft?.id]);

  const edited = !!draft && edits[draft.id] !== undefined && edits[draft.id] !== draft.text;
  const stale = edited || !!draft?.review?.some((n) => n.fixed);
  const frozen = busy || !!working;

  /** Fixes and re-checks save the letter on the server, so local edits are folded in. */
  async function reviewAction(kind: string, run: (id: string, text: string) => Promise<string | null>) {
    if (!draft || working) return;
    const id = draft.id;
    setWorking(kind);
    setReviewError(null);
    const err = await run(id, text);
    setWorking(null);
    if (err) return setReviewError(err);
    setEditing(false);
    setEdits(({ [id]: _, ...rest }) => rest);
  }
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
        {busy && checking && (
          <Card>
            <p className="flex min-h-11 items-center gap-2 px-3 py-2 text-[14px] font-semibold" role="status">
              <Loader2 aria-hidden className="size-4 animate-spin text-ube-600 motion-reduce:animate-none" />
              Checking it against the job post…
            </p>
          </Card>
        )}
        {draft && !busy && (
          <LetterReview
            review={draft.review}
            stale={stale}
            working={working}
            error={reviewError}
            onFix={(noteId) => void reviewAction(noteId, (id, t) => onFix(id, noteId, t))}
            onRecheck={() => void reviewAction("recheck", onRecheck)}
          />
        )}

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
              <Button variant="ghost" disabled={!!working} onClick={() => setEditing((e) => !e)}>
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
