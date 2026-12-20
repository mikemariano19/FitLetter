import { Check, ChevronDown, Copy, Lock, MessageSquareText, Mic, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { InterviewPrep, MessageKind, Messages, WrittenMessage } from "../../lib/types";
import { shortDate } from "../lib";
import { Banner, Button, Card } from "./ui";

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return {
    copied,
    copy: async (key: string, text: string) => {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(null), 2000);
    },
  };
}

const KINDS: { id: MessageKind; label: string; hint: string }[] = [
  { id: "follow_up", label: "Follow-up", hint: "No reply yet? A short, polite note asking about your application." },
  { id: "thank_you", label: "Thank-you", hint: "Send it within a day of your interview." },
];

/**
 * A follow-up (no reply yet) or thank-you (after an interview), written from
 * the letter the user sent. The user copies it into their email; FitLetter
 * never sends anything.
 */
export function MessagesCard({
  messages,
  kinds,
  onWrite,
}: {
  /** null while it loads */
  messages: Messages | null;
  kinds: MessageKind[];
  onWrite: (kind: MessageKind) => Promise<string | null>;
}) {
  const [kind, setKind] = useState<MessageKind>(kinds[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { copied, copy } = useCopy();
  const shown = kinds.includes(kind) ? kind : kinds[0];
  const msg: WrittenMessage | null = messages?.[shown] ?? null;
  const info = KINDS.find((k) => k.id === shown)!;

  async function write() {
    setBusy(true);
    setError(null);
    const err = await onWrite(shown);
    setBusy(false);
    if (err) setError(err);
  }

  return (
    <section aria-labelledby="messages-h">
      <h2 id="messages-h" className="flex items-center gap-2 text-[16px] font-semibold">
        <MessageSquareText aria-hidden className="size-4.5 text-ube-600" />
        Messages to send
      </h2>
      {kinds.length > 1 && (
        <div role="radiogroup" aria-label="Message" className="mt-2 grid grid-cols-2 gap-1 rounded-[12px] bg-ube-50 p-1">
          {KINDS.filter((k) => kinds.includes(k.id)).map((k) => {
            const on = k.id === shown;
            return (
              <button
                key={k.id}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={busy}
                onClick={() => setKind(k.id)}
                className={`min-h-9 rounded-[9px] text-[14px] font-semibold transition-[background-color,color] duration-150 ${
                  on ? "border border-ube-200 bg-surface text-ube-800" : "border border-transparent text-muted hover:text-ink"
                }`}
              >
                {k.label}
              </button>
            );
          })}
        </div>
      )}
      <Card className="mt-2">
        {messages === null ? (
          <div className="flex flex-col gap-2.5 p-4" role="status" aria-label="Loading">
            {[80, 100, 60].map((w) => (
              <span key={w} className="h-3 animate-pulse rounded bg-ube-100 motion-reduce:animate-none" style={{ width: `${w}%` }} />
            ))}
          </div>
        ) : msg ? (
          <>
            <div className="flex items-start gap-2 border-b border-line px-4 py-2.5">
              <p className="min-w-0 flex-1 text-[13px] leading-snug">
                <span className="text-subtle">Subject: </span>
                <span className="font-medium">{msg.subject}</span>
              </p>
              <Button variant="ghost" size="sm" className="-my-1 -mr-2 shrink-0" onClick={() => void copy("subject", msg.subject)}>
                {copied === "subject" ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}
                {copied === "subject" ? "Copied" : "Copy"}
              </Button>
            </div>
            <p className="p-4 text-[15px] leading-relaxed whitespace-pre-wrap">{msg.text}</p>
            <div className="flex items-center justify-between border-t border-line px-2 py-1">
              <Button variant="ghost" loading={busy} onClick={() => void write()}>
                {!busy && <RefreshCw aria-hidden className="size-4" />}
                Write a new one
              </Button>
              <Button variant="ghost" onClick={() => void copy("text", msg.text)}>
                {copied === "text" ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
                {copied === "text" ? "Copied" : "Copy message"}
              </Button>
            </div>
          </>
        ) : (
          <div className="p-4">
            <p className="text-[14px] text-muted">{info.hint} We write it from the letter you sent, so it only says what's true.</p>
            <Button variant="secondary" className="mt-3" loading={busy} onClick={() => void write()}>
              {!busy && <Sparkles aria-hidden className="size-4" />}
              {busy ? "Writing…" : `Write my ${info.label.toLowerCase()}`}
            </Button>
          </div>
        )}
        {error && (
          <div className="border-t border-line p-3">
            <Banner>{error}</Banner>
          </div>
        )}
      </Card>
    </section>
  );
}

/** Pro: likely questions for this interview, answered from the resume, honest answers for the gaps, and what to ask them. */
export function PrepCard({
  prep,
  loading,
  paid,
  onPrepare,
  onUpgrade,
}: {
  prep: InterviewPrep | null;
  /** The saved prep is still loading. */
  loading: boolean;
  paid: boolean;
  onPrepare: () => Promise<string | null>;
  onUpgrade: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { copied, copy } = useCopy();

  async function prepare() {
    setBusy(true);
    setError(null);
    const err = await onPrepare();
    setBusy(false);
    if (err) setError(err);
  }

  return (
    <section aria-labelledby="prep-h">
      <h2 id="prep-h" className="flex items-center gap-2 text-[16px] font-semibold">
        <Mic aria-hidden className="size-4.5 text-ube-600" />
        <span className="flex-1">Interview prep</span>
        {!paid && (
          <span className="inline-flex items-center gap-1 rounded-full bg-ube-50 px-2 py-0.5 text-[12px] font-semibold text-ube-700">
            <Lock aria-hidden className="size-3" /> Pro
          </span>
        )}
      </h2>
      {!paid ? (
        <Card className="mt-2 p-4">
          <p className="text-[14px] text-muted">
            Pro lists the questions this interviewer is likely to ask, with answers built from your resume, calm answers for what you haven&apos;t done yet, and good
            questions to ask them.
          </p>
          <Button variant="secondary" className="mt-3" onClick={onUpgrade}>
            See Pro plans
          </Button>
        </Card>
      ) : loading ? null : !prep ? (
        <Card className="mt-2 p-4">
          <p className="text-[14px] text-muted">
            Get the questions they&apos;re likely to ask for this job, with answers from your resume and honest ways to handle what you haven&apos;t done yet.
          </p>
          {error && (
            <div className="mt-3">
              <Banner>{error}</Banner>
            </div>
          )}
          <Button variant="secondary" className="mt-3" loading={busy} onClick={() => void prepare()}>
            {!busy && <Sparkles aria-hidden className="size-4" />}
            {busy ? "Preparing… this takes about 20 seconds" : "Prepare me"}
          </Button>
        </Card>
      ) : (
        <>
          <p className="mt-1 text-[13px] text-subtle">Say these in your own words. Practise each one out loud once.</p>
          <Card className="mt-2 overflow-hidden">
            <ul className="divide-y divide-line">
              {prep.questions.map((q, i) => (
                <li key={i}>
                  <details className="group">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 py-2 [&::-webkit-details-marker]:hidden">
                      <span className="flex-1 text-[14px] leading-snug font-semibold">{q.question}</span>
                      <ChevronDown aria-hidden className="size-4 shrink-0 text-subtle transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
                    </summary>
                    <div className="px-4 pb-3">
                      <p className="text-[13px] leading-snug text-muted">{q.why}</p>
                      <p className="mt-2 text-[15px] leading-relaxed">{q.answer}</p>
                      {q.check && <p className="mt-1.5 text-[13px] leading-snug font-medium text-warn">{q.check}</p>}
                      <Button variant="ghost" size="sm" className="mt-1 -ml-2" onClick={() => void copy(`q${i}`, q.answer)}>
                        {copied === `q${i}` ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}
                        {copied === `q${i}` ? "Copied" : "Copy"}
                      </Button>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </Card>

          {prep.gaps.length > 0 && (
            <>
              <h3 className="mt-4 text-[14px] font-semibold">If they ask about what you haven&apos;t done</h3>
              <Card className="mt-2">
                <ul className="divide-y divide-line">
                  {prep.gaps.map((g) => (
                    <li key={g.gap} className="px-4 py-3">
                      <p className="text-[13px] font-medium text-warn">{g.gap}</p>
                      <p className="mt-1 text-[15px] leading-relaxed">{g.answer}</p>
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          )}

          {prep.toAsk.length > 0 && (
            <>
              <h3 className="mt-4 text-[14px] font-semibold">Questions to ask them</h3>
              <Card className="mt-2">
                <ul className="divide-y divide-line">
                  {prep.toAsk.map((q) => (
                    <li key={q} className="px-4 py-2.5 text-[15px] leading-snug">
                      {q}
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          )}

          {error && (
            <div className="mt-3">
              <Banner>{error}</Banner>
            </div>
          )}
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-[13px] text-subtle">Prepared {shortDate(prep.createdAt)}</p>
            <Button variant="ghost" loading={busy} onClick={() => void prepare()}>
              {!busy && <RefreshCw aria-hidden className="size-4" />}
              Prepare again
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
