import { BellRing, CircleHelp, Download, Sticker, ExternalLink, ListChecks, MessageSquare, SunMoon, Trash2 } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { LOGO_KEY } from "../../lib/floating";
import { NOTIFY_KEY, pingReminders } from "../../lib/reminders";
import { getTheme, setTheme, type ThemePref } from "../../lib/theme";
import { ApiError, WEB_URL } from "../../lib/api";
import type { User } from "../../lib/types";
import { countRules, LetterRules } from "../components/LetterRules";
import { Banner, Button, Card, Fold, Screen, ScreenHeading, TextField } from "../components/ui";

const planLabels: Record<User["plan"], string> = {
  free: "Free",
  pro_monthly: "Pro, monthly",
  pro_yearly: "Pro, yearly",
  pass: "Job Hunt Pass (30 days)",
};

const linkRow =
  "flex min-h-9 items-center gap-2 rounded-lg px-1 text-[15px] font-medium text-ink transition-colors duration-150 hover:text-ube-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ube-600";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-PH", { month: "long", day: "numeric", year: "numeric", timeZone: "Asia/Manila" });
}

/** FR-3, FR-21: account, plan and billing. PayMongo has no customer portal, so billing is managed here. */
export function Settings({
  user,
  onUpgrade,
  onCancelPlan,
  onPayDue,
  onSignOut,
  onDeleteAccount,
  onDownloadData,
  onSaveRules,
  showStandards = false,
  contactEmail,
}: {
  user: User;
  onUpgrade: () => void;
  onCancelPlan: () => Promise<void>;
  onPayDue: () => Promise<void>;
  onSignOut: () => void;
  onDeleteAccount: () => Promise<void>;
  onDownloadData: () => Promise<void>;
  /** Saves "My letter rules". */
  onSaveRules: (rules: string) => Promise<void>;
  /** Opened from the letter's "See them" link: show FitLetter's standards straight away. */
  showStandards?: boolean;
  /** Feedback and refund requests (beta, BR-8). Hidden until the backend has one. */
  contactEmail: string | null;
}) {
  const [exporting, setExporting] = useState<"busy" | "done" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  async function download() {
    setExporting("busy");
    setExportError(null);
    try {
      await onDownloadData();
      setExporting("done");
    } catch (err) {
      setExportError(err instanceof ApiError ? err.message : "We couldn't prepare your data. Please try again.");
      setExporting(null);
    }
  }

  const version = chrome.runtime?.getManifest?.().version ?? "";
  const feedbackHref = contactEmail
    ? `mailto:${contactEmail}?subject=${encodeURIComponent(`FitLetter feedback (version ${version})`)}`
    : null;
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<"ask" | "busy" | null>(null);
  const [paying, setPaying] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);

  async function cancelPlan() {
    setCancelling("busy");
    setBillingError(null);
    try {
      await onCancelPlan();
      setCancelling(null);
    } catch (err) {
      setBillingError(err instanceof ApiError ? err.message : "We couldn't cancel just now. Please try again.");
      setCancelling("ask");
    }
  }

  async function payDue() {
    setPaying(true);
    setBillingError(null);
    try {
      await onPayDue();
    } catch (err) {
      setBillingError(err instanceof ApiError ? err.message : "We couldn't open the payment page. Please try again.");
    } finally {
      setPaying(false);
    }
  }

  async function del() {
    setDeleting(true);
    setError(null);
    try {
      await onDeleteAccount();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't delete your account. Please try again.");
      setDeleting(false);
    }
  }

  const free = !user.paid;
  const until = user.planExpiresAt ? formatDate(user.planExpiresAt) : null;
  const dateLine = free
    ? null
    : user.planStatus === "past_due"
      ? null
      : user.plan === "pass"
        ? until && `Runs until ${until}. It doesn't renew.`
        : user.planStatus === "canceled"
          ? until && `Pro until ${until}, then Free. It won't renew.`
          : until && `Renews ${until}.`;

  return (
    <Screen>
      <ScreenHeading title="Settings" />
      <div className="flex flex-col gap-2 px-4 pb-6">
        <Card className="flex items-center gap-3 p-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[13px] font-medium text-muted">Signed in as</h2>
            <p className="truncate text-[14px] font-semibold">{user.email}</p>
          </div>
          <Button variant="secondary" size="sm" className="shrink-0" onClick={onSignOut}>
            Sign out
          </Button>
        </Card>

        <Card className="p-3">
          <h2 className="text-[13px] font-medium text-muted">Your plan</h2>
          <p className="text-[14px] font-semibold">{free ? "Free" : planLabels[user.plan]}</p>
          {dateLine && <p className="text-[14px] text-muted">{dateLine}</p>}
          {billingError && (
            <div className="mt-3">
              <Banner>{billingError}</Banner>
            </div>
          )}
          {user.planStatus === "past_due" && !free && (
            <div className="mt-3 flex flex-col gap-3">
              <Banner tone="warn">
                Your last payment didn't go through. You keep Pro until {user.graceEndsAt ? formatDate(user.graceEndsAt) : "the grace period ends"}.
              </Banner>
              <Button block loading={paying} onClick={() => void payDue()}>
                Pay now
              </Button>
            </div>
          )}
          {free && (
            <>
              <p className="mt-0.5 text-[13px] leading-snug text-muted">
                {user.planStatus === "expired" ? "Your paid plan has ended. Everything you saved is still here. " : ""}
                10 job checks and 5 cover letters a month, Professional tone, 25 tracked jobs.
              </p>
              <Button block className="mt-2" onClick={onUpgrade}>
                See Pro plans
              </Button>
            </>
          )}
          {!free && user.plan === "pass" && (
            <Button variant="secondary" block className="mt-3" onClick={onUpgrade}>
              Add another 30 days or go Pro
            </Button>
          )}
          {!free && user.renews && (
            <div className="mt-3 border-t border-line pt-3">
              {cancelling === null ? (
                <Button variant="ghost" className="-ml-3" onClick={() => setCancelling("ask")}>
                  Cancel renewal
                </Button>
              ) : (
                <div className="flex flex-col gap-3">
                  <p className="text-[14px] text-muted">
                    {user.planStatus === "past_due"
                      ? "Cancel Pro? It ends now, since this period wasn't paid. Your resumes, letters and tracker stay."
                      : `Cancel Pro? You keep it until ${until ?? "the end of this period"}, then move to Free. Your resumes, letters and tracker stay.`}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="secondary" className="flex-1" disabled={cancelling === "busy"} onClick={() => setCancelling(null)}>
                      Keep Pro
                    </Button>
                    <Button variant="danger" className="flex-1" loading={cancelling === "busy"} onClick={() => void cancelPlan()}>
                      Cancel renewal
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>

        <Fold title="Your letter rules" icon={ListChecks} summary={countRules(user.letterRules) ? `${countRules(user.letterRules)} set` : "None yet"} defaultOpen={showStandards}>
          <div className="p-3">
            <p className="mb-2 text-[13px] text-muted">Do’s and don’ts every letter follows. The review checks them too.</p>
            <LetterRules rules={user.letterRules} onSave={onSaveRules} showStandards={showStandards} />
          </div>
        </Fold>

        <AppearanceSetting />

        <ToggleSetting
          storageKey={NOTIFY_KEY}
          title="Reminders"
          icon={<BellRing aria-hidden className="size-4 shrink-0 text-ube-600" />}
          // The background worker clears or refreshes the toolbar badge.
          onChange={pingReminders}
        >
          When a follow-up is due, and the day before an interview or other date.
        </ToggleSetting>

        <ToggleSetting storageKey={LOGO_KEY} title="Logo on job pages" icon={<Sticker aria-hidden className="size-4 shrink-0 text-ube-600" />}>
          Opens FitLetter over OnlineJobs.ph, JobStreet and LinkedIn jobs. The toolbar icon still works when this is off.
        </ToggleSetting>

        <Fold title="Your data and help" icon={CircleHelp}>
          <div className="p-3">
            <p className="text-[13px] text-muted">Get a copy of everything FitLetter keeps about you, as a file you can open or take elsewhere.</p>
            {exportError && (
              <div className="mt-3">
                <Banner>{exportError}</Banner>
              </div>
            )}
            <Button variant="secondary" block className="mt-3" loading={exporting === "busy"} onClick={() => void download()}>
              <Download aria-hidden className="size-4" />
              Download my data
            </Button>
            <p className="mt-2 text-[13px] text-subtle" role="status">
              {exporting === "done" ? "Saved to your Downloads folder." : ""}
            </p>
            <ul className="mt-1 flex flex-col border-t border-line pt-1">
              {feedbackHref && (
                <li>
                  <a href={feedbackHref} className={linkRow}>
                    <MessageSquare aria-hidden className="size-4 text-ube-500" />
                    Send feedback
                  </a>
                </li>
              )}
              <li>
                <a href={`${WEB_URL}/privacy`} target="_blank" rel="noreferrer" className={linkRow}>
                  <ExternalLink aria-hidden className="size-4 text-ube-500" />
                  Privacy policy
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
              <li>
                <a href={`${WEB_URL}/terms`} target="_blank" rel="noreferrer" className={linkRow}>
                  <ExternalLink aria-hidden className="size-4 text-ube-500" />
                  Terms of use
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            </ul>
            {version && <p className="tabular mt-2 text-[12px] text-subtle">FitLetter {version}</p>}
          </div>
        </Fold>

        <Fold title="Delete account" icon={Trash2}>
          <div className="p-3">
            <p className="text-[13px] text-muted">
              This removes your account, resumes and all your FitLetter data. It can't be undone.
            </p>
            {error && (
              <div className="mt-3">
                <Banner>{error}</Banner>
              </div>
            )}
            {!confirming ? (
              <Button variant="danger" className="mt-3" onClick={() => setConfirming(true)}>
                Delete my account
              </Button>
            ) : (
              <div className="mt-3 flex flex-col gap-3">
                <TextField
                  label='Type "delete" to confirm'
                  autoFocus
                  autoComplete="off"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                />
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => {
                      setConfirming(false);
                      setTyped("");
                    }}
                  >
                    Keep account
                  </Button>
                  <Button
                    variant="danger"
                    className="flex-1"
                    loading={deleting}
                    disabled={typed.trim().toLowerCase() !== "delete"}
                    onClick={del}
                  >
                    Delete forever
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Fold>
      </div>
    </Screen>
  );
}

/** A switch kept in chrome.storage.local, on this computer only. On unless turned off. */
function ToggleSetting({
  storageKey,
  title,
  icon,
  onChange,
  children,
}: {
  storageKey: string;
  title: string;
  icon: ReactNode;
  onChange?: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    void chrome.storage.local.get(storageKey).then((r) => setOn(r[storageKey] !== false));
  }, [storageKey]);

  async function toggle() {
    const next = !on;
    setOn(next);
    await chrome.storage.local.set({ [storageKey]: next });
    onChange?.();
  }

  return (
    <Card className="px-3 py-2">
      <div className="flex items-center gap-2">
        {icon}
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-h`} className="text-[14px] font-semibold">
            {title}
          </h2>
          <p id={`${id}-d`} className="text-[12px] leading-snug text-muted">
            {children}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={!!on}
          aria-labelledby={`${id}-h`}
          aria-describedby={`${id}-d`}
          disabled={on === null}
          onClick={() => void toggle()}
          className="group grid min-h-9 shrink-0 place-items-center"
        >
          <span
            className={`relative h-7 w-12 rounded-full border-2 transition-colors duration-150 ${on ? "border-ube-600 bg-ube-600" : "border-subtle bg-surface"}`}
          >
            <span
              className={`absolute top-[3px] left-[3px] size-[18px] rounded-full transition-[transform,background-color] duration-150 ease-out motion-reduce:transition-none ${on ? "translate-x-5 bg-surface" : "bg-subtle"}`}
            />
          </span>
        </button>
      </div>
    </Card>
  );
}

/** Light, dark, or follow Chrome. Applies at once and is remembered on this computer. */
function AppearanceSetting() {
  const [pref, setPref] = useState<ThemePref>(getTheme);
  const options = [
    { id: "light", label: "Light", hint: "Always light" },
    { id: "dark", label: "Dark", hint: "Easier on the eyes at night" },
    { id: "system", label: "Auto", hint: "Follows your computer's setting" },
  ] as const;

  return (
    <Card className="flex items-center gap-2 py-1.5 pr-1.5 pl-3">
      <SunMoon aria-hidden className="size-4 shrink-0 text-ube-600" />
      <h2 id="appearance-h" className="flex-1 text-[14px] font-semibold">
        Appearance
      </h2>
      <div role="radiogroup" aria-labelledby="appearance-h" className="grid grid-cols-3 gap-1 rounded-xl bg-ube-50 p-1">
        {options.map(({ id, label, hint }) => {
          const on = pref === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              title={hint}
              onClick={() => {
                setPref(id);
                setTheme(id);
              }}
              className={`min-h-7 rounded-[9px] border px-2.5 text-[13px] font-semibold transition-colors duration-150 ${
                on ? "border-ube-200 bg-surface text-ube-800" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
