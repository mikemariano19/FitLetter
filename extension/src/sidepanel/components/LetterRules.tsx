import { Check } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { ApiError } from "../../lib/api";
import { Standards } from "./Standards";
import { Button } from "./ui";

/** Same limits as the server (LETTER_RULES_MAX). */
const MAX = { chars: 1_000, lines: 12 };

const EXAMPLE = `Always say I can start within 2 weeks.
Don't mention my AutoCAD job for developer roles.
Keep it under 200 words.`;

export const countRules = (rules: string) => rules.split("\n").filter((l) => l.trim()).length;

/**
 * "My letter rules": the user's own do's and don'ts. Every new letter, review
 * and fix follows them, except a rule that would add something untrue.
 */
export function LetterRules({ rules, onSave, note }: { rules: string; onSave: (rules: string) => Promise<void>; note?: string }) {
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
        rows={5}
        placeholder={EXAMPLE}
        onChange={(e) => {
          setValue(e.target.value);
          setSaved(false);
        }}
        aria-describedby={`${id}-hint`}
        aria-invalid={tooMany || tooLong || undefined}
        className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-[14px] leading-relaxed text-ink placeholder:text-subtle transition-colors duration-150 hover:border-ube-300 focus:border-ube-600 focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-ube-200"
      />
      <p id={`${id}-hint`} className="mt-1 flex justify-between gap-3 text-[13px] text-subtle">
        <span>One rule per line. Rules can't add anything your resume doesn't show.</span>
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
        <Button size="sm" variant="secondary" loading={saving} disabled={!changed || tooMany || tooLong} onClick={() => void save()}>
          Save rules
        </Button>
        <span className="text-[13px] text-subtle" role="status">
          {saved && !changed ? (
            <span className="inline-flex items-center gap-1 font-medium text-ok">
              <Check aria-hidden className="size-3.5" />
              Saved
            </span>
          ) : (
            (note ?? "")
          )}
        </span>
      </div>
      <Standards />
    </div>
  );
}
