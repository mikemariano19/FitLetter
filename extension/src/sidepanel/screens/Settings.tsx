import { BellRing, Download, ExternalLink, MessageSquare, Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { NOTIFY_KEY, pingReminders } from "../../lib/reminders";
import { getTheme, setTheme, type ThemePref } from "../../lib/theme";
import { ApiError, WEB_URL } from "../../lib/api";
import type { User } from "../../lib/types";
import { LetterRules } from "../components/LetterRules";
import { Banner, Button, Card, Screen, ScreenHeading, TextField } from "../components/ui";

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
      <div className="flex flex-col gap-3 px-4 pb-6">
        <Card className="p-4">
          <h2 className="text-[13px] font-medium text-muted">Signed in as</h2>
          <p className="mt-0.5 truncate text-[16px] font-semibold">{user.email}</p>
          <Button variant="secondary" block className="mt-3" onClick={onSignOut}>
            Sign out
          </Button>
        </Card>

        <Card className="p-4">
          <h2 className="text-[13px] font-medium text-muted">Your plan</h2>
          <p className="mt-0.5 text-[16px] font-semibold">{free ? "Free" : planLabels[user.plan]}</p>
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
              <p className="mt-2 text-[14px] text-muted">
                {user.planStatus === "expired" ? "Your paid plan has ended. Everything you saved is still here. " : ""}
                10 job checks and 5 cover letters a month, Professional tone, 25 tracked jobs.
              </p>
              <Button block className="mt-3" onClick={onUpgrade}>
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

        <Card className="p-4">
          <h2 className="text-[16px] font-semibold">Your letter rules</h2>
          <p className="mt-1 mb-3 text-[14px] text-muted">Do’s and don’ts every letter follows. The review checks them too.</p>
          <LetterRules rules={user.letterRules} onSave={onSaveRules} />
        </Card>

        <AppearanceSetting />

        <RemindersSetting />

        <Card className="p-4">
          <h2 className="text-[16px] font-semibold">Your data and help</h2>
          <p className="mt-1 text-[14px] text-muted">Get a copy of everything FitLetter keeps about you, as a file you can open or take elsewhere.</p>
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
        </Card>

        <div className="mt-8 rounded-xl border border-bad/25 p-4">
          <h2 className="text-[16px] font-semibold">Delete account</h2>
          <p className="mt-1 text-[14px] text-muted">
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
      </div>
    </Screen>
  );
}

/** Chrome notifications for follow-ups and interviews. On unless turned off; stored on this computer only. */
function RemindersSetting() {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    void chrome.storage.local.get(NOTIFY_KEY).then((r) => setOn(r[NOTIFY_KEY] !== false));
  }, []);

  async function toggle() {
    const next = !on;
    setOn(next);
    await chrome.storage.local.set({ [NOTIFY_KEY]: next });
    // The background worker clears or refreshes the toolbar badge.
    pingReminders();
  }

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <BellRing aria-hidden className="mt-0.5 size-5 shrink-0 text-ube-600" />
        <div className="min-w-0 flex-1">
          <h2 id="reminders-h" className="text-[16px] font-semibold">
            Reminders
          </h2>
          <p id="reminders-d" className="mt-1 text-[14px] text-muted">
            A Chrome notification when it's time to follow up on a job, and the day before an interview or other date.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={!!on}
          aria-labelledby="reminders-h"
          aria-describedby="reminders-d"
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
    { id: "light", label: "Light", Icon: Sun },
    { id: "dark", label: "Dark", Icon: Moon },
    { id: "system", label: "Auto", Icon: Monitor },
  ] as const;

  return (
    <Card className="p-4">
      <h2 id="appearance-h" className="text-[16px] font-semibold">
        Appearance
      </h2>
      <p className="mt-1 text-[14px] text-muted">Dark is easier on the eyes at night. Auto follows your computer's setting.</p>
      <div role="radiogroup" aria-labelledby="appearance-h" className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-ube-50 p-1">
        {options.map(({ id, label, Icon }) => {
          const on = pref === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setPref(id);
                setTheme(id);
              }}
              className={`flex min-h-9 flex-col items-center justify-center gap-0.5 rounded-[10px] border px-1 py-1.5 text-[13px] font-semibold transition-colors duration-150 ${
                on ? "border-ube-200 bg-surface text-ube-800" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              <Icon aria-hidden className="size-4" />
              {label}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
