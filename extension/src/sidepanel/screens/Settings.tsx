import { useState } from "react";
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

/** FR-3, FR-21. Billing management arrives with milestone 4. */
export function Settings({
  user,
  onUpgrade,
  onSignOut,
  onDeleteAccount,
}: {
  user: User;
  onUpgrade: () => void;
  onSignOut: () => void;
  onDeleteAccount: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function del() {
    setDeleting(true);
    setError(null);
    try {
      await onDeleteAccount();
    } catch {
      setError("We couldn't delete your account. Please try again.");
      setDeleting(false);
    }
  }

  const dateLine =
    user.planExpiresAt &&
    (user.plan === "pass" || user.planStatus === "canceled"
      ? `Ends ${formatDate(user.planExpiresAt)}`
      : `Renews ${formatDate(user.planExpiresAt)}`);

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
          <p className="mt-0.5 text-[16px] font-semibold">{planLabels[user.plan]}</p>
          {dateLine && <p className="text-[14px] text-muted">{dateLine}</p>}
          {user.planStatus === "past_due" && (
            <div className="mt-3">
              <Banner tone="warn">Your last payment didn't go through. Update your payment to keep Pro.</Banner>
            </div>
          )}
          {user.plan === "free" && (
            <>
              <p className="mt-2 text-[14px] text-muted">10 job checks and 5 cover letters a month, Professional tone, 25 tracked jobs.</p>
              <Button block className="mt-3" onClick={onUpgrade}>
                See Pro plans
              </Button>
            </>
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
