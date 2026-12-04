import { useState } from "react";
import { ApiError } from "../../lib/api";
import type { User } from "../../lib/types";
import { Banner, Button, Card, Screen, ScreenHeading, TextField } from "../components/ui";

const planLabels: Record<User["plan"], string> = {
  free: "Free",
  pro_monthly: "Pro, monthly",
  pro_yearly: "Pro, yearly",
  pass: "Job Hunt Pass (30 days)",
};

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
}: {
  user: User;
  onUpgrade: () => void;
  onCancelPlan: () => Promise<void>;
  onPayDue: () => Promise<void>;
  onSignOut: () => void;
  onDeleteAccount: () => Promise<void>;
}) {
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

        <div className="mt-8 rounded-xl border border-bad/25 p-4">
          <h2 className="text-[16px] font-semibold">Delete account</h2>
          <p className="mt-1 text-[14px] text-muted">
            This removes your account, resumes and all your LetterFit data. It can't be undone.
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
