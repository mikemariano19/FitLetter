import { ClipboardList, ListChecks, Loader2, Undo2, Wand2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type ComponentType, type ReactNode } from "react";
import { aiTells, HUMANIZE_TOOLS, type HumanizeMode } from "../../lib/humanize";
import type { ApplyStep } from "../../lib/types";
import { ApplyChecklist, stepsLeft, type StepsDone } from "./ApplySteps";
import { countRules, LetterRules } from "./LetterRules";
import { Button } from "./ui";

type Tool = "humanize" | "todo" | "rules";

function ToolButton({
  icon: Icon,
  label,
  open,
  controls,
  onClick,
  children,
}: {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  label: string;
  open: boolean;
  controls: string;
  onClick: () => void;
  /** A count, dot or spinner after the label. */
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onClick}
      className={`flex min-h-9 min-w-0 flex-auto items-center justify-center gap-1.5 rounded-lg px-1.5 text-[13px] font-semibold transition-colors duration-150 ${
        open ? "bg-ube-100 text-ube-800" : "text-muted hover:bg-ube-50 hover:text-ink"
      }`}
    >
      <Icon aria-hidden className="size-4 shrink-0 text-ube-600" />
      <span className="truncate">{label}</span>
      {children}
    </button>
  );
}

/**
 * Everything that acts on the letter, in one row at the top of its card: Humanize,
 * the post's to-do list and the user's letter rules. The row sticks under the
 * header, so a long letter never has to be scrolled to reach them. One opens at a
 * time, over the letter like a menu, so the letter never moves.
 */
export function LetterTools({
  text,
  working,
  disabled,
  error,
  canUndo,
  onRun,
  onUndo,
  steps,
  done,
  onToggleStep,
  rules,
  onSaveRules,
  onSeeStandards,
}: {
  text: string;
  /** "h:<mode>" while a rewrite runs. */
  working: string | null;
  disabled: boolean;
  error: string | null;
  canUndo: boolean;
  onRun: (mode: HumanizeMode) => void;
  onUndo: () => void;
  steps: ApplyStep[];
  done: StepsDone;
  onToggleStep: (i: number, checked: boolean) => void;
  rules: string;
  onSaveRules: (rules: string) => Promise<void>;
  onSeeStandards: () => void;
}) {
  const id = useId();
  const [open, setOpen] = useState<Tool | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    // While Settings covers the letter (its "See them" link), the panel waits as it was.
    const shown = () => !!root.current && root.current.offsetParent !== null;
    const onPointer = (e: PointerEvent) => {
      if (shown() && !root.current!.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !shown()) return;
      e.preventDefault(); // Esc closes this first, not the whole floating panel.
      setOpen(null);
      focusTab(open);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /** The control that had focus is hidden once its panel closes: hand focus back to the tab. */
  const focusTab = (tool: Tool) => root.current?.querySelector<HTMLElement>(`[aria-controls="${id}-${tool}"]`)?.focus({ preventScroll: true });
  /** Runs a rewrite or Undo and gets out of the way, so the letter can be seen changing. */
  const closeAnd = (act: () => void) => {
    act();
    setOpen(null);
    focusTab("humanize");
  };
  const toggle = (tool: Tool) => setOpen((o) => (o === tool ? null : tool));
  const { words, flatRhythm } = aiTells(text);
  const flagged = words.length > 0 || flatRhythm;
  const left = stepsLeft(steps, done);
  const ruleCount = countRules(rules);
  // Panels stay mounted while closed, so rules being typed aren't lost.
  const panel = (tool: Tool) => ({ id: `${id}-${tool}`, hidden: open !== tool, className: "absolute -inset-x-px top-full max-h-[50vh] overflow-y-auto rounded-b-xl border border-ube-300 bg-surface p-3" });

  return (
    // Sits right under TopBar: 57px, or 89px with the free-uses strip.
    <div ref={root} className="sticky top-[57px] z-10 rounded-t-xl border-b border-line bg-surface in-[header[data-strip]~*]:top-[89px]">
      <div className="flex gap-1 p-1">
        <ToolButton icon={Wand2} label="Humanize" open={open === "humanize"} controls={`${id}-humanize`} onClick={() => toggle("humanize")}>
          {working ? (
            <Loader2 aria-hidden className="size-3.5 shrink-0 animate-spin text-ube-600 motion-reduce:animate-none" />
          ) : (
            flagged &&
            !disabled && (
              <span className="size-2 shrink-0 rounded-full bg-warn" title="Sounds AI-written">
                <span className="sr-only">, sounds AI-written</span>
              </span>
            )
          )}
        </ToolButton>
        {steps.length > 0 && (
          <ToolButton icon={ClipboardList} label="To do" open={open === "todo"} controls={`${id}-todo`} onClick={() => toggle("todo")}>
            <span className={`tabular shrink-0 ${left ? "text-warn" : "text-ok"}`}>{left || "✓"}</span>
          </ToolButton>
        )}
        <ToolButton icon={ListChecks} label="Rules" open={open === "rules"} controls={`${id}-rules`} onClick={() => toggle("rules")}>
          {ruleCount > 0 && <span className="tabular shrink-0 text-subtle">{ruleCount}</span>}
        </ToolButton>
      </div>

      <div {...panel("humanize")}>
        <div className="flex items-start gap-2">
          <p className="flex-1 text-[13px] leading-snug" role="status" aria-live="polite">
            {flagged ? (
              <span className="text-warn">
                {words.length > 0 && <>AI-sounding: {words.map((w) => `“${w}”`).join(", ")}. </>}
                {flatRhythm && "Every sentence is about the same length. "}
                Try Sound natural.
              </span>
            ) : (
              <span className="text-subtle">No AI-sounding words found.</span>
            )}
          </p>
          {canUndo && (
            <Button variant="ghost" size="sm" disabled={disabled} onClick={() => closeAnd(onUndo)} className="-my-1.5 -mr-2 shrink-0">
              <Undo2 aria-hidden className="size-3.5" />
              Undo
            </Button>
          )}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {HUMANIZE_TOOLS.map((t) => (
            <Button
              key={t.id}
              variant="secondary"
              size="sm"
              loading={working === `h:${t.id}`}
              disabled={disabled}
              onClick={() => closeAnd(() => onRun(t.id))}
              title={t.hint}
              aria-label={`${t.label}: ${t.hint}`}
              className="justify-start"
            >
              {t.label}
            </Button>
          ))}
        </div>
      </div>
      {steps.length > 0 && (
        <div {...panel("todo")}>
          <p className="text-[13px] leading-snug text-subtle">Before you send it: the post asks every applicant to do these.</p>
          <ApplyChecklist steps={steps} done={done} onToggle={onToggleStep} />
        </div>
      )}
      <div {...panel("rules")}>
        <LetterRules rules={rules} onSave={onSaveRules} onSeeStandards={onSeeStandards} />
      </div>

      {/* Outside the panels, so a failed rewrite is seen even when they're closed. */}
      {error && (
        <p role="alert" className="border-t border-line bg-surface px-3 py-2 text-[13px] text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
