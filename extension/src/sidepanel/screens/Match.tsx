import { CircleCheck, CircleDashed, CircleMinus } from "lucide-react";
import type { Analysis, JobPost, ParsedResume } from "../../lib/types";
import { plural, sourceLabel } from "../lib";
import { ActionBar, Button, Card, Screen } from "../components/ui";

function verdict(score: number) {
  if (score >= 75) return { label: "Strong fit", tone: "text-ok", bar: "bg-ok" };
  if (score >= 50) return { label: "Good fit", tone: "text-ube-700", bar: "bg-ube-600" };
  return { label: "A stretch", tone: "text-warn", bar: "bg-warn" };
}

/** FR-9 / FR-10: score, what you have (with where it's from), what's missing (with an honest tip). */
export function Match({
  job,
  analysis,
  resume,
  usage,
  onWrite,
}: {
  job: JobPost;
  analysis: Analysis;
  resume: ParsedResume;
  usage: string | null;
  onWrite: () => void;
}) {
  const v = verdict(analysis.score);
  const required = job.requirements.length;
  const metRequired = analysis.met.filter((m) => m.kind === "required" && !m.partial).length;

  return (
    <Screen>
      <div className="px-4 pt-5 pb-4">
        <p className="truncate text-[14px] text-muted">{[job.title, job.company].filter(Boolean).join(" · ")}</p>
        <div className="mt-3 flex items-end gap-3">
          <p className="tabular text-[44px] leading-none font-bold tracking-[-0.02em]" aria-label={`Fit score ${analysis.score} out of 100`}>
            {analysis.score}
          </p>
          <div className="pb-1">
            <p className={`text-[16px] font-semibold ${v.tone}`}>{v.label}</p>
            <p className="text-[13px] text-muted">
              Meets {metRequired} of {plural(required, "must-have")}
            </p>
          </div>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-ube-100" aria-hidden>
          <div className={`h-full origin-left rounded-full ${v.bar}`} style={{ transform: `scaleX(${analysis.score / 100})` }} />
        </div>
      </div>

      <div className="flex flex-col gap-3 px-4 pb-6">
        <Card>
          <h2 className="px-4 pt-4 pb-2 text-[16px] font-semibold">What you have</h2>
          {analysis.met.length === 0 ? (
            <p className="px-4 pb-4 text-[14px] text-muted">Your resume doesn't clearly show any of this post's requirements yet.</p>
          ) : (
            <ul>
              {analysis.met.map((m) => (
                <li key={m.requirement} className="flex gap-3 border-t border-line px-4 py-3">
                  {m.partial ? (
                    <CircleDashed aria-label="Partly" className="mt-0.5 size-4.5 shrink-0 text-ube-500" />
                  ) : (
                    <CircleCheck aria-label="Yes" className="mt-0.5 size-4.5 shrink-0 text-ok" />
                  )}
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium">
                      {m.requirement}
                      {m.kind === "nice" && <NiceTag />}
                    </p>
                    <p className="mt-0.5 text-[13px] text-muted">
                      {m.partial ? "Close: " : ""}“{m.evidence}”
                    </p>
                    <p className="mt-1 text-[12px] font-medium text-ube-700">From {sourceLabel(resume, m.source)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {analysis.gaps.length > 0 && (
          <Card>
            <h2 className="px-4 pt-4 pb-1 text-[16px] font-semibold">What's missing</h2>
            <p className="px-4 pb-2 text-[13px] text-muted">Your letter won't claim these. Here's how to handle them honestly.</p>
            <ul>
              {analysis.gaps.map((g) => (
                <li key={g.requirement} className="flex gap-3 border-t border-line px-4 py-3">
                  <CircleMinus aria-label="Missing or partial" className="mt-0.5 size-4.5 shrink-0 text-warn" />
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium">
                      {g.requirement}
                      {g.kind === "nice" && <NiceTag />}
                    </p>
                    <p className="mt-0.5 text-[13px] text-muted">{g.tip}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      <ActionBar>
        <Button block onClick={onWrite}>
          Write my cover letter
        </Button>
        {usage && <p className="mt-2 text-center text-[13px] text-subtle">{usage}</p>}
      </ActionBar>
    </Screen>
  );
}

function NiceTag() {
  return <span className="ml-2 inline-block rounded-full bg-ube-50 px-2 py-0.5 align-middle whitespace-nowrap text-[12px] font-semibold text-ube-700">Nice to have</span>;
}
