import { BellOff, BellRing, CalendarPlus, Check, Copy, ExternalLink, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ApplicationPatch } from "../../lib/api";
import { DAY, daysFromToday, daysSince, EVENT_KINDS, eventLabel, fromManila, manilaDay, whenLabel } from "../../lib/reminders";
import type { Application, ApplicationEvent, ApplicationEventKind, ApplicationStatus, InterviewPrep, MessageKind, Messages } from "../../lib/types";
import { MessagesCard, PrepCard } from "../components/AfterApplying";
import { Banner, Button, Card, IconButton, Screen, SelectField, TextArea, TextField } from "../components/ui";
import { shortDate, STATUSES } from "../lib";

/** FR-17: change status, keep notes, and get back to the letter that was sent. */
export function ApplicationView({
  application,
  letterText,
  error,
  onStatus,
  onSaveNotes,
  onRemove,
  onFollowUp,
  onAddEvent,
  onDeleteEvent,
  messages,
  prep,
  paid,
  onWriteMessage,
  onPrepare,
  onUpgrade,
}: {
  /** null while it loads, with the letter. */
  messages: Messages | null;
  prep: InterviewPrep | null;
  paid: boolean;
  /** Each resolves with an error message, or null. */
  onWriteMessage: (kind: MessageKind) => Promise<string | null>;
  onPrepare: () => Promise<string | null>;
  onUpgrade: () => void;
  application: Application;
  /** null while it loads */
  letterText: string | null;
  error: string | null;
  onStatus: (s: ApplicationStatus) => Promise<void>;
  onSaveNotes: (notes: string) => Promise<void>;
  onRemove: () => Promise<void>;
  onFollowUp: (patch: Pick<ApplicationPatch, "followUpAt" | "followedUp">) => Promise<void>;
  onAddEvent: (event: Omit<ApplicationEvent, "id">) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
}) {
  // Moving to Interview with nothing on the calendar: ask when it is.
  const [askInterview, setAskInterview] = useState(false);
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
      const upcoming = application.events.some((e) => daysFromToday(e.at) >= 0);
      if (s === "interview" && !upcoming) setAskInterview(true);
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
  const hasInterview = application.events.some((e) => e.kind === "interview");
  const interviewing = application.status === "interview" || application.status === "offer" || (application.status === "applied" && hasInterview);
  const msgKinds: MessageKind[] =
    application.status === "drafted" || application.status === "rejected" ? [] : interviewing ? ["thank_you", "follow_up"] : ["follow_up"];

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
            className="-ml-1 mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-1 text-[15px] font-semibold text-ube-700 underline-offset-4 hover:underline"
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
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-4 text-[15px] font-medium transition-colors duration-150 ${
                    on ? "border-ube-300 bg-ube-100 font-semibold text-ube-800" : "border-line bg-surface text-ink hover:border-ube-300 hover:bg-ube-50"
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
          {application.status === "applied" && <FollowUp application={application} onFollowUp={onFollowUp} />}
        </section>

        {msgKinds.length > 0 && <MessagesCard messages={messages} kinds={msgKinds} onWrite={onWriteMessage} />}

        {interviewing && <PrepCard prep={prep} loading={messages === null} paid={paid} onPrepare={onPrepare} onUpgrade={onUpgrade} />}

        <Dates
          key={askInterview ? "ask" : "idle"}
          events={application.events}
          askInterview={askInterview}
          onAdd={async (e) => {
            await onAddEvent(e);
            setAskInterview(false);
          }}
          onDelete={onDeleteEvent}
        />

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
                  <Button variant="ghost" aria-expanded={showLetter} onClick={() => setShowLetter((v) => !v)}>
                    {showLetter ? "Show less" : "Show full letter"}
                  </Button>
                  <Button variant="ghost" onClick={() => void copy()}>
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

const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString();

/** While a job sits at Applied: when FitLetter will nudge a follow-up, and a way to change it. */
function FollowUp({
  application: a,
  onFollowUp,
}: {
  application: Application;
  onFollowUp: (patch: Pick<ApplicationPatch, "followUpAt" | "followedUp">) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const run = async (patch: Pick<ApplicationPatch, "followUpAt" | "followedUp">) => {
    setBusy(true);
    try {
      await onFollowUp(patch);
    } catch {
      /* the parent shows the error */
    } finally {
      setBusy(false);
    }
  };
  const due = a.followUpAt && Date.parse(a.followUpAt) <= Date.now();

  if (due) {
    const since = a.followedUpAt ? `You followed up ${daysSince(a.followedUpAt)} days ago` : `You applied ${daysSince(a.appliedAt ?? a.createdAt)} days ago`;
    return (
      <div className="mt-3 rounded-xl border border-warn/30 bg-warn-bg p-3">
        <p className="flex items-start gap-2 text-[14px] leading-snug text-warn">
          <BellRing aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong className="font-semibold">{since} and haven't heard back.</strong> A short, polite email asking about your application can help. We'll write one for you below.
          </span>
        </p>
        <div className="mt-2.5 flex gap-2">
          <Button variant="secondary" className="flex-1" loading={busy} onClick={() => void run({ followedUp: true })}>
            I followed up
          </Button>
          <Button variant="ghost" className="flex-1" disabled={busy} onClick={() => void run({ followUpAt: null })}>
            Stop reminders
          </Button>
        </div>
      </div>
    );
  }

  const options = [
    { value: "7", label: "In 1 week" },
    { value: "14", label: "In 2 weeks" },
    { value: "21", label: "In 3 weeks" },
    { value: "off", label: "Don't remind me" },
  ];
  return (
    <div className="mt-3 flex items-end gap-3 rounded-xl border border-line bg-canvas p-3">
      <p className="min-w-0 flex-1 pb-1 text-[13px] leading-snug text-muted">
        {a.followUpAt ? (
          <>
            <BellRing aria-hidden className="mr-1 inline size-3.5 -translate-y-px text-ube-600" />
            We'll remind you to follow up on <strong className="font-semibold text-ink">{shortDate(a.followUpAt)}</strong> if you haven't heard back.
          </>
        ) : (
          <>
            <BellOff aria-hidden className="mr-1 inline size-3.5 -translate-y-px" />
            Follow-up reminders are off for this job.
          </>
        )}
      </p>
      <SelectField
        label="Remind me"
        className="w-34 shrink-0"
        value=""
        disabled={busy}
        onChange={(e) => {
          const v = e.target.value;
          if (v) void run({ followUpAt: v === "off" ? null : inDays(Number(v)) });
        }}
      >
        <option value="">Change</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </SelectField>
    </div>
  );
}

/** Calendar: interviews, tests and other dates for this job. */
function Dates({
  events,
  askInterview,
  onAdd,
  onDelete,
}: {
  events: ApplicationEvent[];
  askInterview: boolean;
  onAdd: (e: Omit<ApplicationEvent, "id">) => Promise<void>;
  onDelete: (eventId: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(askInterview);
  const [kind, setKind] = useState<ApplicationEventKind>("interview");
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  async function save() {
    if (!day) return setFormError("Pick the day.");
    setSaving(true);
    setFormError(null);
    try {
      await onAdd({ kind, at: fromManila(day, time || null), allDay: !time, note: note.trim() });
      setOpen(false);
      setDay("");
      setTime("");
      setNote("");
    } catch {
      /* the parent shows the error */
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="dates-h">
      <h2 id="dates-h" className="text-[16px] font-semibold">
        Dates
      </h2>
      {events.length === 0 && !open && <p className="mt-1 text-[14px] text-muted">Interviews, tests or a day to follow up. They show on your calendar.</p>}

      {events.length > 0 && (
        <Card className="mt-2 overflow-hidden">
          <ul className="divide-y divide-line">
            {events.map((e) => {
              const past = daysFromToday(e.at) < 0;
              return (
                <li key={e.id} className="flex items-start gap-3 py-2 pr-1 pl-4">
                  <span className="min-w-0 flex-1 py-1">
                    <span className={`flex items-center gap-2 text-[14px] font-semibold ${past ? "text-muted" : ""}`}>
                      {eventLabel(e.kind)}
                      {past && <span className="rounded-full border border-line px-2 py-px text-[12px] font-medium text-subtle">Past</span>}
                    </span>
                    <span className={`block text-[13px] ${past ? "text-subtle" : "text-ube-700"}`}>
                      {whenLabel(e)}
                      {e.allDay && " (all day)"}
                    </span>
                    {e.note && <span className="mt-0.5 block text-[13px] text-muted">{e.note}</span>}
                  </span>
                  <IconButton
                    label={`Remove ${eventLabel(e.kind).toLowerCase()} on ${whenLabel(e)}`}
                    disabled={removing === e.id}
                    className="hover:bg-bad-bg hover:text-bad"
                    onClick={async () => {
                      setRemoving(e.id);
                      try {
                        await onDelete(e.id);
                      } catch {
                        /* the parent shows the error */
                      } finally {
                        setRemoving(null);
                      }
                    }}
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </IconButton>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {open ? (
        <Card className="mt-2 p-4">
          {askInterview && <p className="mb-3 text-[14px] font-semibold text-ube-800">Nice! When is the interview?</p>}
          <div className="flex flex-col gap-3">
            <SelectField label="What" value={kind} onChange={(e) => setKind(e.target.value as ApplicationEventKind)}>
              {EVENT_KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </SelectField>
            <div className="grid grid-cols-[1fr_8.5rem] gap-2">
              <TextField label="Day" type="date" value={day} min={manilaDay(Date.now() - 365 * DAY)} onChange={(e) => setDay(e.target.value)} />
              <TextField label="Time (optional)" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
            <TextField
              label="Note (optional)"
              placeholder="Zoom link or who you'll meet"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <p className="-mt-1 text-[13px] text-subtle">Times are Philippine time. We'll remind you the day before.</p>
            {formError && <Banner>{formError}</Banner>}
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button className="flex-1" loading={saving} onClick={() => void save()}>
                Save date
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <Button variant="secondary" block className="mt-2" onClick={() => setOpen(true)}>
          <CalendarPlus aria-hidden className="size-4" />
          Add a date
        </Button>
      )}
    </section>
  );
}
