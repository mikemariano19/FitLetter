import { useEffect, useState } from "react";
import { Screen } from "../components/ui";

const STEPS = ["Opening your PDF", "Finding your skills", "Reading your work history", "Checking projects and schooling"];

/** Shown while the backend parses the resume. Steps are paced, not tracked: the API is one call. */
export function Parsing({ fileName }: { fileName: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 2200);
    return () => window.clearInterval(id);
  }, []);

  return (
    <Screen>
      <div className="flex flex-1 flex-col px-4 pt-8">
        <h1 className="text-[22px] font-bold tracking-[-0.01em]">Reading your resume</h1>
        <p className="mt-1.5 truncate text-muted">{fileName}</p>
        <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-ube-100" aria-hidden>
          <div
            className="h-full origin-left rounded-full bg-ube-600 transition-transform duration-700 ease-out"
            style={{ transform: `scaleX(${(step + 1) / (STEPS.length + 1)})` }}
          />
        </div>
        <ol className="mt-6 flex flex-col gap-3" aria-live="polite">
          {STEPS.map((label, i) => (
            <li
              key={label}
              className={`flex items-center gap-3 text-[15px] transition-colors duration-300 ${i <= step ? "text-ink" : "text-subtle"}`}
            >
              <span
                className={`size-2 rounded-full transition-colors duration-300 ${i < step ? "bg-ok" : i === step ? "bg-ube-600" : "bg-line"}`}
              />
              {label}
              {i < step && <span className="sr-only">(done)</span>}
            </li>
          ))}
        </ol>
        <p className="mt-auto pb-6 text-[13px] text-subtle">This usually takes 10 to 20 seconds.</p>
      </div>
    </Screen>
  );
}
