import { Check } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { ApiError } from "../../lib/api";
import { Standards } from "./Standards";
import { Button } from "./ui";

/** Same limits as the server (LETTER_RULES_MAX). */
const MAX = { chars: 1_000, lines: 12 };

const EXAMPLE = `Always say I can start within 2 weeks.
Don't mention my AutoCAD job.
Keep it under 200 words.`;

export const countRules = (rules: string) => rules.split("\n").filter((l) => l.trim()).length;

/**
 * "My letter rules": the user's own do's and don'ts. Every new letter, review
 * and fix follows them, except a rule that would add something untrue.
 */
export function LetterRules({
  rules,
  onSave,
  showStandards = false,
  onSeeStandards,
}: {
  rules: string;
  onSave: (rules: string) => Promise<void>;
  /** Start with the standards open and in view. */
  showStandards?: boolean;
  /** On the letter screen: a link to the standards in Settings instead of the list itself. */
  onSeeStandards?: () => void;
}) {
  const id = useId();
  const [value, setValue] = useState(rules);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setValue(rules), [rules]);

  const count = countRules(value);
  const tooMany = count > MAX.lines;
  const tooLong = value.length > MAX.chars;
  const changed = value.trim() !== rules.trim();

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await onSave(value);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't save your rules. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <label htmlFor={id} className="sr-only">
        Your letter rules, one per line
      </label>
      <textarea
        id={id}
        value={value}
        rows={3}
        placeholder={EXAMPLE}
        onChange={(e) => {
          setValue(e.target.value);
          setSaved(false);
        }}
        aria-describedby={`${id}-hint`}
        aria-invalid={tooMany || tooLong || undefined}
        className="field-sizing-content max-h-60 min-h-20 w-full rounded-lg border border-line bg-surface px-3 py-2 text-[14px] leading-normal text-ink placeholder:text-subtle transition-colors duration-150 hover:border-ube-300 focus:border-ube-600 focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-ube-200"
      />
      <p id={`${id}-hint`} className="mt-1 flex justify-between gap-3 text-[12px] leading-snug text-subtle">
        <span>One rule per line. New letters follow them, but can&apos;t claim what your resume doesn&apos;t show.</span>
        <span className={`tabular shrink-0 ${tooMany || tooLong ? "font-semibold text-bad" : ""}`}>
          {tooLong ? `${value.length}/${MAX.chars}` : `${count}/${MAX.lines}`}
        </span>
      </p>
      {error && (
        <p role="alert" className="mt-2 text-[13px] text-bad">
          {error}
        </p>
      )}
      <div className="mt-2 flex items-center gap-3">
        <Button size="sm" variant="secondary" className="shrink-0" loading={saving} disabled={!changed || tooMany || tooLong} onClick={() => void save()}>
          {saved && !changed && <Check aria-hidden className="size-3.5" />}
          {saved && !changed ? "Saved" : "Save rules"}
        </Button>
        <span className="sr-only" role="status">
          {saved && !changed ? "Rules saved" : ""}
        </span>
        {onSeeStandards && (
          <p className="text-[12px] leading-snug text-subtle">
            FitLetter&apos;s standards always apply.{" "}
            <button
              type="button"
              onClick={onSeeStandards}
              className="relative font-semibold text-ube-700 underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-2"
            >
              See them
            </button>
          </p>
        )}
      </div>
      {!onSeeStandards && <Standards show={showStandards} />}
    </div>
  );
}
