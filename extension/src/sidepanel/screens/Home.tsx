import { CheckCircle2, CircleAlert, FileText, Search } from "lucide-react";
import type { Resume, User } from "../../lib/types";
import { Banner, Button, Card, Screen } from "../components/ui";

export function Home({
  user,
  resume,
  onEdit,
  onReplace,
  justSaved = false,
}: {
  user: User;
  resume: Resume;
  onEdit: () => void;
  onReplace: () => void;
  justSaved?: boolean;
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
        <p className="mt-1.5 text-muted">Your resume is ready to use on job posts.</p>
      </div>

      <div className="flex flex-col gap-3 px-4 pb-6">
        {justSaved && <Banner tone="ok">Saved. LetterFit will use this resume for your matches and letters.</Banner>}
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
            <Button variant="ghost" className="flex-1" onClick={onReplace}>
              Replace
            </Button>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-ube-50 text-ube-600">
              <Search aria-hidden className="size-5" />
            </span>
            <div>
              <h2 className="text-[16px] font-semibold">Next: open a job post</h2>
              <p className="mt-1 text-[14px] text-muted">
                Go to a job on OnlineJobs.ph, LinkedIn or JobStreet with this panel open. Fit scores and cover letters are coming in the next
                update.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </Screen>
  );
}
