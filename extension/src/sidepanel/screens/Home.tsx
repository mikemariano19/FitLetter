import { CheckCircle2, CircleAlert, FileText } from "lucide-react";
import type { ActiveJob } from "../../lib/job";
import { JobPanel } from "../components/JobPanel";
import type { Resume, User } from "../../lib/types";
import { Banner, Button, Card, Screen } from "../components/ui";

const DAY = 86_400_000;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-PH", { month: "long", day: "numeric", timeZone: "Asia/Manila" });

/** Section 5.4 step 6, BR-4 and BR-6: one plan message at a time, most urgent first. */
function PlanNotice({ user, justUpgraded, onAction }: { user: User; justUpgraded: boolean; onAction: (to: "settings" | "upgrade") => void }) {
  const link = (label: string, to: "settings" | "upgrade") => (
    <button type="button" onClick={() => onAction(to)} className="relative font-semibold underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-3">
      {label}
    </button>
  );
  if (user.paid && user.planStatus === "past_due") {
    return (
      <Banner tone="warn">
        Your last payment didn't go through. You keep Pro until {user.graceEndsAt ? day(user.graceEndsAt) : "the grace period ends"}. {link("Pay now", "settings")}
      </Banner>
    );
  }
  if (justUpgraded) {
    return (
      <Banner tone="ok">
        {user.plan === "pass" && user.planExpiresAt
          ? `Your Job Hunt Pass is on until ${day(user.planExpiresAt)}. No monthly limits until then.`
          : "You're on Pro. No more monthly limits."}
      </Banner>
    );
  }
  const endsSoon = user.paid && !user.renews && user.planExpiresAt && new Date(user.planExpiresAt).getTime() - Date.now() <= 3 * DAY;
  if (endsSoon && user.planExpiresAt) {
    return (
      <Banner tone="info">
        {user.plan === "pass" ? "Your Job Hunt Pass" : "Your Pro plan"} ends on {day(user.planExpiresAt)}. {link("Keep going", "upgrade")}
      </Banner>
    );
  }
  return null;
}

export function Home({
  user,
  resume,
  onEdit,
  onReplace,
  justSaved = false,
  justUpgraded = false,
  onPlanAction,
  activeJob,
  jobError,
  checksLine,
  onCheck,
  onPaste,
  onRetryJob,
  resumes,
  jobResumeId,
  onJobResume,
  onVersions,
}: {
  user: User;
  resume: Resume;
  onEdit: () => void;
  onReplace: () => void;
  justSaved?: boolean;
  justUpgraded?: boolean;
  onPlanAction: (to: "settings" | "upgrade") => void;
  activeJob: ActiveJob | null;
  jobError: string | null;
  checksLine: string | null;
  onCheck: () => void;
  onPaste: () => void;
  /** Reviewed versions for the per-job picker (FR-6). */
  resumes: Resume[];
  jobResumeId: string | null;
  onJobResume: (id: string) => void;
  /** Opens the versions list; Free sees it too, as the way to Pro's versions. */
  onVersions: () => void;
  onRetryJob: () => void;
}) {
  const first = (user.name ?? resume.parsed.name ?? "").split(" ")[0];
  const p = resume.parsed;
  const plural = (n: number, one: string, many: string) => ({ n, label: n === 1 ? one : many });
  const counts = [
    plural(p.skills.length, "Skill", "Skills"),
    plural(p.experience.length, "Job", "Jobs"),
    plural(p.projects.length, "Project", "Projects"),
    plural(p.education.length, "School", "Schools"),
  ];

  return (
    <Screen>
      <div className="px-4 pt-5 pb-4">
        <h1 className="text-[22px] leading-tight font-bold tracking-[-0.01em]">{first ? `Hi, ${first}` : "You're all set"}</h1>
        <p className="mt-1.5 text-muted">Open a job post and see how well you fit.</p>
      </div>

      <div className="flex flex-col gap-3 px-4 pb-6">
        {justSaved && <Banner tone="ok">Saved. LetterFit will use this resume for your matches and letters.</Banner>}
        <PlanNotice user={user} justUpgraded={justUpgraded} onAction={onPlanAction} />
        <JobPanel active={activeJob} usage={checksLine} error={jobError} onCheck={onCheck} onPaste={onPaste} onRetry={onRetryJob}
          resumes={resumes}
          resumeId={jobResumeId ?? resume.id}
          onResume={onJobResume}
        />
        <Card className="p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-ube-50 text-ube-600">
              <FileText aria-hidden className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-[16px] font-semibold">{resume.label}</h2>
              <p className="truncate text-[13px] text-muted">{resume.fileName}</p>
            </div>
            {resume.reviewed ? (
              <span className="flex items-center gap-1 rounded-full bg-ok-bg px-2 py-1 text-[12px] font-semibold text-ok">
                <CheckCircle2 aria-hidden className="size-3.5" /> Checked
              </span>
            ) : (
              <span className="flex items-center gap-1 rounded-full bg-warn-bg px-2 py-1 text-[12px] font-semibold text-warn">
                <CircleAlert aria-hidden className="size-3.5" /> Needs a check
              </span>
            )}
          </div>
          <dl className="mt-4 grid grid-cols-4 gap-2 border-t border-line pt-3">
            {counts.map((c) => (
              <div key={c.label}>
                <dd className="tabular text-[20px] leading-none font-bold">{c.n}</dd>
                <dt className="mt-1 text-[12px] text-muted">{c.label}</dt>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={onEdit}>
              {resume.reviewed ? "Edit" : "Check it now"}
            </Button>
            {user.paid || resumes.length > 1 ? (
              <Button variant="ghost" className="flex-1" onClick={onVersions}>
                Versions
              </Button>
            ) : (
              <Button variant="ghost" className="flex-1" onClick={onReplace}>
                Replace
              </Button>
            )}
          </div>
        </Card>

      </div>
    </Screen>
  );
}
