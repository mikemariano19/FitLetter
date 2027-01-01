import { Check, ChevronDown, CircleHelp, Copy, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { copyText } from "../../lib/clipboard";
import type { ParsedResume, ScreeningAnswer } from "../../lib/types";
import { sourceLabel } from "../lib";
import { Banner, Button, Fold, IconButton, TextField } from "./ui";

/** Per job, the post's questions and the user's own together (backend MAX_ANSWERS). */
const MAX = 10;

/** Square-bracket blanks ("[your start date]") are what the user has to fill in. */
function withBlanks(text: string) {
  return text.split(/(\[[^\]]{1,80}\])/g).map((part, i) =>
    /^\[.*\]$/.test(part) ? (
      <mark key={i} className="rounded-[3px] bg-warn-bg px-0.5 font-semibold text-warn">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

/**
 * Answers to the employer's questions, written from resume facts only. The
 * post's own questions come first; the user can add any question an
 * application form asks. Every plan.
 */
export function Answers({
  questions,
  answers,
  resume,
  onAnswer,
  onRemove,
}: {
  /** The post's questions; null if the post was read before questions were. */
  questions: string[] | null;
  answers: ScreeningAnswer[] | null;
  resume: ParsedResume;
  /** Resolves with an error message, or null. */
  onAnswer: (body: { question?: string; redo?: string }) => Promise<string | null>;
  onRemove: (answerId: string) => Promise<string | null>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  /** The answers on screen before the user asked their own: one that isn't here is new, and opens. */
  const before = useRef<Set<string> | null>(null);

  const postQs = questions ?? [];
  const list = answers ?? [];
  const full = list.length >= MAX;

  async function run(key: string, call: () => Promise<string | null>) {
    setBusy(key);
    setError(null);
    const err = await call();
    setBusy(null);
    if (err) setError(err);
    return !err;
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    const q = draft.trim();
    if (q.length < 5) return setError("Type the whole question.");
    before.current = new Set(list.map((a) => a.id));
    if (await run("add", () => onAnswer({ question: q }))) setDraft("");
  }

  async function copy(a: ScreeningAnswer) {
    await copyText(a.answer);
    setCopied(a.id);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(null), 2000);
  }

  const toFill = list.filter((a) => a.needsYou).length;
  const unanswered = answers === null && postQs.length > 0;

  return (
    <Fold
      title="Answer their questions"
      icon={CircleHelp}
      summary={unanswered ? `${postQs.length} in the post` : toFill ? `${toFill} to fill in` : list.length ? `${list.length} ready` : undefined}
      tone={unanswered || toFill ? "warn" : "ok"}
    >
      {unanswered ? (
        <div className="p-3">
          <p className="text-[14px] text-muted">The post asks applicants to answer these. Skipping them is one of the quickest ways to get passed over.</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-[14px]">
            {postQs.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ol>
          {error && (
            <div className="mt-3">
              <Banner>{error}</Banner>
            </div>
          )}
          <Button variant="secondary" className="mt-3" loading={busy === "all"} onClick={() => void run("all", () => onAnswer({}))}>
            {busy !== "all" && <Sparkles aria-hidden className="size-4" />}
            {busy === "all" ? "Writing answers…" : "Write my answers"}
          </Button>
        </div>
      ) : (
        <>
          <p className="px-3 py-2.5 text-[13px] leading-snug text-muted">
            {list.length
              ? "Written from your resume. Fill in anything in brackets, then copy each one into the form."
              : "Application forms often ask questions of their own. Type one and we'll answer it from your resume."}
          </p>
          {list.length > 0 && (
            <ul>
              {list.map((a) => (
                <li key={a.id} className="border-t border-line">
                  <details className="group" open={!!before.current && !before.current.has(a.id)}>
                    <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
                      <span className="flex-1 text-[14px] leading-snug font-semibold">{a.question}</span>
                      {a.needsYou && <span className="shrink-0 text-[12px] font-semibold text-warn">Fill in</span>}
                      <ChevronDown aria-hidden className="size-4 shrink-0 text-subtle transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
                    </summary>
                    <div className="px-3 pb-2">
                      <p className="text-[14px] leading-relaxed whitespace-pre-wrap">{withBlanks(a.answer)}</p>
                      {a.needsYou && <p className="mt-1.5 text-[13px] leading-snug font-medium text-warn">{a.needsYou}</p>}
                      {a.sources.length > 0 && (
                        <p className="mt-1 text-[12px] font-medium text-ube-700">From {a.sources.map((s) => sourceLabel(resume, s)).join(", ")}</p>
                      )}
                      <div className="mt-1 -ml-2 flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => void copy(a)}>
                          {copied === a.id ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}
                          {copied === a.id ? "Copied" : "Copy"}
                        </Button>
                        <Button variant="ghost" size="sm" loading={busy === a.id} disabled={!!busy} onClick={() => void run(a.id, () => onAnswer({ redo: a.id }))}>
                          {busy !== a.id && <RefreshCw aria-hidden className="size-3.5" />}
                          Write again
                        </Button>
                        <span className="flex-1" />
                        <IconButton
                          label={`Remove the answer to: ${a.question}`}
                          disabled={!!busy}
                          className="hover:bg-bad-bg hover:text-bad"
                          onClick={() => void run(`rm:${a.id}`, () => onRemove(a.id))}
                        >
                          <Trash2 aria-hidden className="size-4" />
                        </IconButton>
                      </div>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={(e) => void add(e)} className="border-t border-line p-3">
            {full ? (
              <p className="text-[13px] text-subtle">You have {MAX} answers for this job. Remove one to add another.</p>
            ) : (
              <>
                <TextField
                  label="Another question"
                  placeholder="Why do you want to work with us?"
                  maxLength={500}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <Button type="submit" variant="secondary" className="mt-2" loading={busy === "add"} disabled={!!busy && busy !== "add"}>
                  Answer it
                </Button>
              </>
            )}
            {error && (
              <div className="mt-3">
                <Banner>{error}</Banner>
              </div>
            )}
          </form>
        </>
      )}
    </Fold>
  );
}
