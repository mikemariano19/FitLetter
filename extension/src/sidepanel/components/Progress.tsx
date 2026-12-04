import { useEffect, useState } from "react";
import { Screen } from "./ui";

/** Paced steps for a single server call: honest about waiting, not a fake percentage. */
export function Progress({ title, subtitle, steps, note }: { title: string; subtitle?: string; steps: string[]; note: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 2400);
    return () => window.clearInterval(id);
  }, [steps.length]);

  return (
    <Screen>
      <div className="flex flex-1 flex-col px-4 pt-8">
        <h1 className="text-[22px] font-bold tracking-[-0.01em]">{title}</h1>
        {subtitle && <p className="mt-1.5 truncate text-muted">{subtitle}</p>}
        <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-ube-100" aria-hidden>
          <div
            className="h-full origin-left rounded-full bg-ube-600 transition-transform duration-700 ease-out"
            style={{ transform: `scaleX(${(step + 1) / (steps.length + 1)})` }}
          />
        </div>
        <ol className="mt-6 flex flex-col gap-3" aria-live="polite">
          {steps.map((label, i) => (
            <li key={label} className={`flex items-center gap-3 text-[15px] transition-colors duration-300 ${i <= step ? "text-ink" : "text-subtle"}`}>
              <span className={`size-2 rounded-full transition-colors duration-300 ${i < step ? "bg-ok" : i === step ? "bg-ube-600" : "bg-line"}`} />
              {label}
              {i < step && <span className="sr-only">(done)</span>}
            </li>
          ))}
        </ol>
        <p className="mt-auto pb-6 text-[13px] text-subtle">{note}</p>
      </div>
    </Screen>
  );
}
