import { ArrowLeft, ListChecks, Settings } from "lucide-react";
import type { PlanLimits, Usage, User } from "../../lib/types";
import { IconButton } from "./ui";

const planNames: Record<User["plan"], string> = {
  free: "Free",
  pro_monthly: "Pro",
  pro_yearly: "Pro",
  pass: "Job Hunt Pass",
};

export function TopBar({
  user,
  usage,
  limits,
  showUsage = false,
  onSettings,
  onTracker,
  onUpgrade,
  onBack,
  alerts = 0,
}: {
  user: User | null;
  usage?: Usage | null;
  limits?: PlanLimits | null;
  /** FR-19: remaining free uses, on the screens where they matter. */
  showUsage?: boolean;
  onSettings?: () => void;
  onTracker?: () => void;
  onUpgrade?: () => void;
  onBack?: () => void;
  /** Follow-ups due and dates today or tomorrow: a dot on the tracker button. */
  alerts?: number;
}) {
  const free = user?.plan === "free";
  const checks = usage?.matchChecksLeft;
  const letters = usage?.draftsLeft;
  const strip = showUsage && free && limits?.matchChecks != null && checks != null && letters != null;
  const out = strip && (checks === 0 || letters === 0);

  return (
    <header data-strip={strip || undefined} className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur-sm">
      <div className="flex h-14 items-center gap-1 px-2">
        {onBack ? (
          <IconButton label="Back" onClick={onBack}>
            <ArrowLeft aria-hidden className="size-5" />
          </IconButton>
        ) : (
          <span className="w-2" />
        )}
        <Wordmark compact={!!onBack} />
        <div className={`ml-auto flex items-center gap-1 ${onSettings || onTracker ? "" : "pr-2"}`}>
          {user &&
            (free && onUpgrade ? (
              <button
                type="button"
                onClick={onUpgrade}
                aria-label="Free plan. See Pro plans"
                className="relative mr-1 rounded-full bg-ube-50 px-2.5 py-1 text-[13px] font-semibold text-ube-700 transition-colors duration-150 after:absolute after:-inset-x-1 after:-inset-y-2.5 hover:bg-ube-100"
              >
                Free
              </button>
            ) : (
              <span className="mr-1 rounded-full bg-ube-50 px-2.5 py-1 text-[13px] font-semibold text-ube-700">
                {planNames[user.plan]}
                {user.planStatus === "past_due" && " · payment due"}
              </span>
            ))}
          {onTracker && (
            <IconButton
              label={alerts > 0 ? `Your applications (${alerts} need${alerts === 1 ? "s" : ""} attention)` : "Your applications"}
              onClick={onTracker}
              className="relative"
            >
              <ListChecks aria-hidden className="size-5" />
              {alerts > 0 && <span aria-hidden className="absolute top-2.5 right-2.5 size-2 rounded-full bg-warn ring-2 ring-surface" />}
            </IconButton>
          )}
          {onSettings && (
            <IconButton label="Settings" onClick={onSettings}>
              <Settings aria-hidden className="size-5" />
            </IconButton>
          )}
        </div>
      </div>
      {strip && (
        <div className="flex h-8 items-center justify-between gap-2 border-t border-line/70 px-4 text-[13px]">
          <p className={`tabular truncate ${out ? "font-medium text-warn" : "text-muted"}`}>
            {checks} {checks === 1 ? "check" : "checks"} · {letters} {letters === 1 ? "letter" : "letters"} left this month
          </p>
          {onUpgrade && (
            <button
              type="button"
              onClick={onUpgrade}
              className="relative shrink-0 font-semibold text-ube-700 underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-[13px] hover:underline"
            >
              Upgrade
            </button>
          )}
        </div>
      )}
    </header>
  );
}

/** Placeholder mark until the real brand assets arrive. On narrow panels with a back button, the mark stands alone. */
function Wordmark({ compact }: { compact: boolean }) {
  return (
    <span className="flex items-center gap-2 text-[17px] font-bold tracking-[-0.01em]">
      <svg aria-hidden viewBox="0 0 24 24" className="size-6 shrink-0">
        <rect width="24" height="24" rx="7" fill="var(--color-ube-600)" />
        <path d="M8 17.5v-11h8M8 12h6" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className={compact ? "max-[379px]:sr-only" : ""}>FitLetter</span>
    </span>
  );
}
