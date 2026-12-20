import { ChevronDown, CircleCheck, CircleDashed, CircleMinus, Lock, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import type { Analysis, JobPost, ParsedResume, SimilarApplication, Tweak } from "../../lib/types";
import type { ScamFlag } from "../../lib/scam";
import { Answers } from "../components/Answers";
import { ApplySteps } from "../components/ApplySteps";
import { ScamNotice } from "../components/ScamNotice";
import { SimilarNotice } from "../components/SimilarNotice";
import { plural, sourceLabel } from "../lib";
import { ActionBar, Banner, Button, Card, Screen } from "../components/ui";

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
  resumeLabel,
  usage,
  onWrite,
  paid,
  tweaksBusy,
  tweaksError,
  onTweaks,
  onMarkTweak,
  onUpgrade,
  similar,
  onOpenSimilar,
  scam,
  onAnswer,
  onRemoveAnswer,
}: {
  job: JobPost;
  analysis: Analysis;
  resume: ParsedResume;
  /** Shown when the user keeps more than one version (FR-6). */
  resumeLabel: string | null;
  usage: string | null;
  onWrite: () => void;
  paid: boolean;
  tweaksBusy: boolean;
  tweaksError: string | null;
  onTweaks: () => void;
  onMarkTweak: (t: Tweak, applied: boolean) => void;
  onUpgrade: () => void;
  /** Tracked jobs like this one: a last check before writing another letter. */
  similar: SimilarApplication[];
  onOpenSimilar: (applicationId: string) => void;
  /** Scam warning signs found in the post's text. */
  scam: ScamFlag[];
  /** Answers to the employer's questions; each resolves with an error message or null. */
  onAnswer: (body: { question?: string; redo?: string }) => Promise<string | null>;
  onRemoveAnswer: (answerId: string) => Promise<string | null>;
}) {
  const v = verdict(analysis.score);
  const required = job.requirements.length;
  const metRequired = analysis.met.filter((m) => m.kind === "required" && !m.partial).length;

  return (
    <Screen>
      <div className="px-4 pt-5 pb-4">
        {/* The job is what this screen is about; the score below is its summary. */}
        <h1 className="truncate text-[14px] font-normal text-muted">{[job.title, job.company].filter(Boolean).join(" · ") || "This job"}</h1>
        {resumeLabel && <p className="mt-0.5 truncate text-[13px] text-subtle">Checked with your &ldquo;{resumeLabel}&rdquo; resume</p>}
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
        <ScamNotice flags={scam} />
        <SimilarNotice similar={similar} onOpen={onOpenSimilar} />
        <ApplySteps steps={job.applySteps ?? []} />
        {resume.projects.length === 0 && showsWork(job) && (
          <Banner tone="info">
            <strong className="font-semibold">Your resume has no projects or portfolio.</strong> For jobs like this, a letter that points to work the employer can
            open stands out far more. Before writing, add a link under Projects &amp; portfolio (Edit on your resume, on the home screen).
          </Banner>
        )}
        <Section title="What you have" count={analysis.met.length === 0 ? "None yet" : `${analysis.met.length} met`}>
          {analysis.met.length === 0 ? (
            <p className="border-t border-line px-4 py-3 text-[14px] text-muted">Your resume doesn't clearly show any of this post's requirements yet.</p>
          ) : (
            <ul>
              {analysis.met.map((m) => (
                <li key={m.requirement} className="flex gap-3 border-t border-line px-4 py-3">
                  {m.partial ? (
                    <CircleDashed aria-hidden className="mt-0.5 size-4.5 shrink-0 text-ube-500" />
                  ) : (
                    <CircleCheck aria-hidden className="mt-0.5 size-4.5 shrink-0 text-ok" />
                  )}
                  <span className="sr-only">{m.partial ? "Partly met:" : "Met:"}</span>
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
        </Section>

        {analysis.gaps.length > 0 && (
          <Section title="What's missing" count={plural(analysis.gaps.length, "gap")}>
            <p className="border-t border-line px-4 py-2 text-[13px] text-muted">Your letter won't claim these. Here's how to handle them honestly.</p>
            <ul>
              {analysis.gaps.map((g) => (
                <li key={g.requirement} className="flex gap-3 border-t border-line px-4 py-3">
                  <CircleMinus aria-hidden className="mt-0.5 size-4.5 shrink-0 text-warn" />
                  <span className="sr-only">Missing:</span>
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
          </Section>
        )}

        <Answers questions={job.questions} answers={analysis.answers} resume={resume} onAnswer={onAnswer} onRemove={onRemoveAnswer} />

        <Tweaks
          tweaks={analysis.tweaks}
          resume={resume}
          paid={paid}
          busy={tweaksBusy}
          error={tweaksError}
          onTweaks={onTweaks}
          onMark={onMarkTweak}
          onUpgrade={onUpgrade}
        />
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

/** Jobs where employers want to see the work itself: software, data, design, writing, video and marketing. */
const SHOWS_WORK =
  /\b(?:developer|engineer|engineering|programm\w*|software|full[- ]?stack|front[- ]?end|back[- ]?end|devops|data scien\w*|data analyst|javascript|typescript|python|java|react|node(?:\.js)?|sql|apis?|cloud|aws|machine learning|designer|design|ux|ui|graphic\w*|illustrat\w*|branding|photograph\w*|video\w*|editor|animat\w*|motion graphics|writer|writing|copywrit\w*|content creat\w*|social media|marketing|seo|wordpress|shopify|canva|figma|photoshop|portfolio)\b/i;
function showsWork(job: JobPost) {
  return SHOWS_WORK.test([job.title, ...job.requirements, ...job.niceToHave].join(" \n "));
}

/** A card that starts collapsed, so long lists don't push the rest of the screen down. */
function Section({ title, count, children }: { title: string; count: string; children: ReactNode }) {
  return (
    <Card>
      <details className="group">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-xl px-4 [&::-webkit-details-marker]:hidden">
          <h2 className="flex-1 text-[16px] font-semibold">{title}</h2>
          <span className="text-[13px] font-medium text-subtle">{count}</span>
          <ChevronDown aria-hidden className="size-4 shrink-0 text-subtle transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        {children}
      </details>
    </Card>
  );
}

function NiceTag() {
  return <span className="ml-2 inline-block rounded-full bg-ube-50 px-2 py-0.5 align-middle whitespace-nowrap text-[12px] font-semibold text-ube-700">Nice to have</span>;
}

const KIND_LABEL: Record<Tweak["kind"], string> = {
  reword: "Reword a bullet",
  add_skill: "Add a skill you already show",
  summary: "Sharpen your summary",
};

/** FR-15 (Pro): 2–3 honest resume changes for this job, each markable as done. */
function Tweaks({
  tweaks,
  resume,
  paid,
  busy,
  error,
  onTweaks,
  onMark,
  onUpgrade,
}: {
  tweaks: Tweak[] | null;
  resume: ParsedResume;
  paid: boolean;
  busy: boolean;
  error: string | null;
  onTweaks: () => void;
  onMark: (t: Tweak, applied: boolean) => void;
  onUpgrade: () => void;
}) {
  return (
    <Card>
      <h2 className="flex items-center gap-2 px-4 pt-4 pb-1 text-[16px] font-semibold">
        Tune your resume for this job
        {!paid && (
          <span className="inline-flex items-center gap-1 rounded-full bg-ube-50 px-2 py-0.5 text-[12px] font-semibold text-ube-700">
            <Lock aria-hidden className="size-3" /> Pro
          </span>
        )}
      </h2>
      {!paid ? (
        <div className="px-4 pb-4">
          <p className="text-[14px] text-muted">Pro suggests 2 or 3 honest changes, using only what your resume already shows.</p>
          <Button variant="secondary" className="mt-3" onClick={onUpgrade}>
            See Pro plans
          </Button>
        </div>
      ) : tweaks === null ? (
        <div className="px-4 pb-4">
          <p className="text-[14px] text-muted">Get 2 or 3 changes that make your resume speak to this job. Nothing is added that your resume doesn't already show.</p>
          {error && (
            <div className="mt-3">
              <Banner>{error}</Banner>
            </div>
          )}
          <Button variant="secondary" className="mt-3" loading={busy} onClick={onTweaks}>
            {!busy && <Sparkles aria-hidden className="size-4" />}
            {busy ? "Finding changes…" : "Suggest changes"}
          </Button>
        </div>
      ) : tweaks.length === 0 ? (
        <p className="px-4 pb-4 text-[14px] text-muted">Your resume already speaks to this job well. We have no honest changes to suggest.</p>
      ) : (
        <>
          <p className="px-4 pb-2 text-[13px] text-muted">Make these in your own resume file, then tick them off.</p>
          <ul>
            {tweaks.map((t) => (
              <li key={t.id} className="border-t border-line px-4 py-3">
                <p className="text-[13px] font-medium text-ube-700">
                  {KIND_LABEL[t.kind]} · {sourceLabel(resume, t.source)}
                </p>
                {t.before && (
                  <p className="mt-1 text-[13px] text-muted">
                    <span className="font-medium">Now:</span> {t.before}
                  </p>
                )}
                <p className="mt-1 text-[15px]">
                  <span className="font-medium">{t.kind === "add_skill" ? "Add:" : "Try:"}</span> {t.after}
                </p>
                <p className="mt-1 text-[13px] text-muted">{t.why}</p>
                <label className="mt-1 -ml-1 inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-[10px] px-1 text-[14px] font-medium">
                  <input
                    type="checkbox"
                    checked={t.applied}
                    onChange={(e) => onMark(t, e.target.checked)}
                    className="size-4.5 accent-ube-600"
                  />
                  I&apos;ve made this change
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
