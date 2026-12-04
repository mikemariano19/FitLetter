import { ArrowLeft, Settings } from "lucide-react";
import type { User } from "../../lib/types";
import { IconButton } from "./ui";

const planNames: Record<User["plan"], string> = {
  free: "Free",
  pro_monthly: "Pro",
  pro_yearly: "Pro",
  pass: "Job Hunt Pass",
};

export function TopBar({
  user,
  onSettings,
  onBack,
}: {
  user: User | null;
  onSettings?: () => void;
  onBack?: () => void;
}) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-1 border-b border-line bg-white/95 px-2 backdrop-blur-sm">
      {onBack ? (
        <IconButton label="Back" onClick={onBack}>
          <ArrowLeft aria-hidden className="size-5" />
        </IconButton>
      ) : (
        <span className="w-2" />
      )}
      <Wordmark />
      <div className={`ml-auto flex items-center gap-1 ${onSettings ? "" : "pr-2"}`}>
        {user && (
          <span className="rounded-full bg-ube-50 px-2.5 py-1 text-[13px] font-semibold text-ube-700">
            {planNames[user.plan]}
            {user.planStatus === "past_due" && " · payment due"}
          </span>
        )}
        {onSettings && (
          <IconButton label="Settings" onClick={onSettings}>
            <Settings aria-hidden className="size-5" />
          </IconButton>
        )}
      </div>
    </header>
  );
}

/** Placeholder mark until the real brand assets arrive. */
function Wordmark() {
  return (
    <span className="flex items-center gap-2 text-[17px] font-bold tracking-[-0.01em]">
      <svg aria-hidden viewBox="0 0 24 24" className="size-6">
        <rect width="24" height="24" rx="7" fill="var(--color-ube-600)" />
        <path d="M8 6.5v11h8" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      LetterFit
    </span>
  );
}
