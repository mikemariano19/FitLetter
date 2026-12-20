import { Check } from "lucide-react";
import { useState } from "react";
import type { PaidPlan, Plan, PlanLimits, Usage } from "../../lib/types";
import { ActionBar, Banner, Button, Screen } from "../components/ui";
import { resetDay } from "../lib";

export type UpgradeReason = "checks" | "drafts" | "tone" | "tracker" | "tweaks" | "prep" | "resumes" | "projects" | "browse";

/** SRD 5.1. Prices are starting points; the backend owns the real ones once billing lands (milestone 4). */
const PLANS: { id: PaidPlan; name: string; price: string; per: string; note: string; tag?: string }[] = [
  { id: "pro_monthly", name: "Pro monthly", price: "₱199", per: "a month", note: "Card or Maya. Cancel anytime." },
  { id: "pro_yearly", name: "Pro yearly", price: "₱1,590", per: "a year", note: "About ₱133 a month. Card or Maya.", tag: "Save 33%" },
  { id: "pass", name: "Job Hunt Pass", price: "₱249", per: "once, for 30 days", note: "Pay with GCash, Maya, QR Ph or card. Doesn't renew." },
];

const BENEFITS = [
  "Unlimited job checks and cover letters",
  "All three tones: Professional, Friendly and Concise",
  "Up to 5 resume versions",
  "Link 5 projects for FitLetter to read, not 2",
  "Keep 5 versions of each letter, not 2",
  "Track as many applications as you like",
  "Interview prep for every interview: likely questions, answers from your resume",
];

/** FR-20 and section 5.4: shown in place of an error whenever a free limit is hit. */
export function Upgrade({
  reason,
  limits,
  usage,
  error,
  busy,
  waiting,
  currentPlan,
  onContinue,
}: {
  reason: UpgradeReason;
  limits: PlanLimits | null;
  usage: Usage | null;
  error: string | null;
  busy: boolean;
  /** A payment tab is open; the panel is watching for the plan change. */
  waiting: boolean;
  /** The plan the user is paying for now, if any. */
  currentPlan: Plan | null;
  onContinue: (plan: PaidPlan) => void;
}) {
  const [plan, setPlan] = useState<PaidPlan>("pro_monthly");
  const back = usage ? resetDay(usage.resetsAt) : "the 1st";

  const copy: Record<UpgradeReason, { title: string; body: string }> = {
    checks: {
      title: `You've used your ${limits?.matchChecks ?? 10} free job checks`,
      body: `They come back on ${back}. Go Pro to keep checking jobs today.`,
    },
    drafts: {
      title: `You've used your ${limits?.drafts ?? 5} free cover letters`,
      body: `They come back on ${back}. Go Pro to keep writing today.`,
    },
    tone: {
      title: "Friendly and Concise come with Pro",
      body: "Free letters use the Professional tone. Pro lets you match the tone to each job.",
    },
    tracker: {
      title: "Your tracker is full",
      body: `Free keeps ${limits?.trackerEntries ?? 25} jobs. Everything you've saved stays. Pro tracks as many as you like.`,
    },
    tweaks: {
      title: "Resume tweaks come with Pro",
      body: "Pro suggests small, honest changes to your resume for each job, using only what's already in it.",
    },
    prep: {
      title: "Interview prep comes with Pro",
      body: "Pro lists the questions this interviewer is likely to ask, with answers from your resume and honest ways to handle what you haven't done yet.",
    },
    resumes: {
      title: "Keep a resume for each kind of job",
      body: "Free keeps one resume. Pro keeps up to 5 versions, and you pick which one to use for each job.",
    },
    projects: {
      title: "Show recruiters more of your work",
      body: `Free links ${limits?.projectLinks ?? 2} projects. Pro links up to 5, and FitLetter reads each one so your letters can point to it.`,
    },
    browse:
      currentPlan === "pass"
        ? { title: "Keep your job hunt going", body: "Add another 30-day Pass, or switch to Pro so it renews on its own." }
        : { title: "Go Pro for your job hunt", body: "No monthly limits, so you can tailor every application." },
  };

  return (
    <Screen>
      <div className="px-4 pt-5 pb-4">
        <h1 className="text-[22px] leading-tight font-bold tracking-[-0.01em] text-balance">{copy[reason].title}</h1>
        <p className="mt-1.5 text-[15px] text-muted text-pretty">{copy[reason].body}</p>
      </div>

      <div className="flex flex-col gap-5 px-4 pb-6">
        <ul className="flex flex-col gap-2">
          {BENEFITS.map((b) => (
            <li key={b} className="flex items-start gap-2.5 text-[15px]">
              <Check aria-hidden className="mt-0.5 size-4.5 shrink-0 text-ube-600" strokeWidth={2.5} />
              {b}
            </li>
          ))}
        </ul>

        <fieldset>
          <legend className="text-[16px] font-semibold">Choose a plan</legend>
          <div className="mt-2 flex flex-col gap-2">
            {PLANS.map((p) => {
              const on = plan === p.id;
              return (
                <label
                  key={p.id}
                  className={`relative flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-[border-color,background-color] duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ube-600 ${
                    on ? "border-ube-300 bg-ube-50" : "border-line bg-surface hover:border-ube-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="plan"
                    value={p.id}
                    checked={on}
                    onChange={() => setPlan(p.id)}
                    className="mt-1 size-4.5 shrink-0 accent-ube-600 focus-visible:outline-none"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span className="flex items-center gap-2 text-[16px] font-semibold">
                        {p.name}
                        {p.tag && <span className="rounded-full bg-ube-100 px-2 py-0.5 text-[12px] font-semibold text-ube-800">{p.tag}</span>}
                      </span>
                      <span className="tabular text-[15px]">
                        <span className="font-bold">{p.price}</span> <span className="text-muted">{p.per}</span>
                      </span>
                    </span>
                    <span className="mt-1 block text-[14px] text-muted">{p.note}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {currentPlan === "pass" && (
          <p className="text-[14px] text-muted text-pretty">
            {plan === "pass"
              ? "Another Pass adds 30 days after your current one ends."
              : "Pro starts as soon as you pay and replaces the rest of your Pass."}
          </p>
        )}
        <p className="text-[13px] text-subtle text-pretty">
          Unlimited means up to 300 AI actions a month, far more than a busy job hunt needs. Your resumes, letters and tracker stay yours on any plan.
        </p>
      </div>

      <ActionBar>
        {(error || waiting) && (
          <div className="mb-3" aria-live="polite">
            <Banner tone="info">{error ?? "Finish paying in the new tab. This panel updates on its own when it's done."}</Banner>
          </div>
        )}
        <Button block loading={busy} onClick={() => onContinue(plan)}>
          Continue to payment
        </Button>
        <p className="mt-2 text-center text-[13px] text-subtle">You'll pay on PayMongo's secure page. FitLetter never sees your card or wallet details.</p>
      </ActionBar>
    </Screen>
  );
}
