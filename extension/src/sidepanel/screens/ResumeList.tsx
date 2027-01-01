import { CircleAlert, FileText, Plus } from "lucide-react";
import { useState } from "react";
import type { Resume } from "../../lib/types";
import { ActionBar, Banner, Button, Card, Screen, ScreenHeading, TextField } from "../components/ui";

/** FR-6: several resume versions ("Admin", "Customer support"), one of them the default. */
export function ResumeList({
  resumes,
  limit,
  paid,
  error,
  onEdit,
  onMakeDefault,
  onRename,
  onDelete,
  onAdd,
}: {
  resumes: Resume[];
  limit: number;
  paid: boolean;
  error: string | null;
  onEdit: (r: Resume) => void;
  onMakeDefault: (r: Resume) => Promise<void>;
  onRename: (r: Resume, label: string) => Promise<void>;
  onDelete: (r: Resume) => Promise<void>;
  onAdd: () => void;
}) {
  const [mode, setMode] = useState<{ id: string; kind: "rename" | "delete" } | null>(null);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const atLimit = resumes.length >= limit;

  async function run(id: string, fn: () => Promise<void>) {
    setBusy(id);
    try {
      await fn();
      setMode(null);
    } catch {
      /* the parent shows the error */
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen>
      <ScreenHeading title="Your resumes">
        {paid ? "Keep a version for each kind of job. FitLetter uses the default unless you pick another." : "Free keeps one resume. Pro keeps up to 5 versions."}
      </ScreenHeading>
      <div className="flex flex-col gap-2 px-4 pb-6">
        {error && <Banner>{error}</Banner>}
        {resumes.map((r) => {
          const renaming = mode?.id === r.id && mode.kind === "rename";
          const deleting = mode?.id === r.id && mode.kind === "delete";
          return (
            <Card key={r.id} className="px-3 py-2.5">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-ube-50 text-ube-600">
                  <FileText aria-hidden className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[14px] font-semibold">{r.label}</h2>
                  <p className="truncate text-[13px] text-muted">{r.fileName}</p>
                </div>
                {r.isDefault ? (
                  <span className="shrink-0 rounded-full bg-ube-50 px-2 py-0.5 text-[12px] font-semibold text-ube-700">Default</span>
                ) : !r.reviewed ? (
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-warn-bg px-2 py-0.5 text-[12px] font-semibold text-warn">
                    <CircleAlert aria-hidden className="size-3.5" /> Needs a check
                  </span>
                ) : null}
              </div>

              {renaming ? (
                <form
                  className="mt-3 flex flex-col gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (label.trim()) void run(r.id, () => onRename(r, label.trim()));
                  }}
                >
                  <TextField label="Name" autoFocus maxLength={40} value={label} onChange={(e) => setLabel(e.target.value)} />
                  <div className="flex gap-2">
                    <Button type="button" variant="secondary" className="flex-1" onClick={() => setMode(null)}>
                      Cancel
                    </Button>
                    <Button type="submit" className="flex-1" loading={busy === r.id} disabled={!label.trim()}>
                      Save name
                    </Button>
                  </div>
                </form>
              ) : deleting ? (
                <div className="mt-3 flex flex-col gap-2">
                  <p className="text-[14px] text-muted">Delete &ldquo;{r.label}&rdquo;? Matches made with it go too. Your tracker stays.</p>
                  <div className="flex gap-2">
                    <Button variant="secondary" className="flex-1" onClick={() => setMode(null)}>
                      Keep it
                    </Button>
                    <Button variant="danger" className="flex-1" loading={busy === r.id} onClick={() => void run(r.id, () => onDelete(r))}>
                      Delete
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  <Button variant="secondary" size="sm" aria-label={`${r.reviewed ? "Edit" : "Check it now"}: ${r.label}`} onClick={() => onEdit(r)}>
                    {r.reviewed ? "Edit" : "Check it now"}
                  </Button>
                  {!r.isDefault && r.reviewed && (
                    <Button variant="ghost" size="sm" className="px-2!" aria-label={`Make ${r.label} the default`} loading={busy === r.id} onClick={() => void run(r.id, () => onMakeDefault(r))}>
                      Make default
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="px-2!"
                    aria-label={`Rename ${r.label}`}
                    onClick={() => {
                      setLabel(r.label);
                      setMode({ id: r.id, kind: "rename" });
                    }}
                  >
                    Rename
                  </Button>
                  {resumes.length > 1 && (
                    <Button variant="ghost" size="sm" className="px-2! text-bad! hover:bg-bad-bg!" aria-label={`Delete ${r.label}`} onClick={() => setMode({ id: r.id, kind: "delete" })}>
                      Delete
                    </Button>
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <ActionBar>
        <Button block variant={paid ? "primary" : "secondary"} disabled={paid && atLimit} onClick={onAdd}>
          <Plus aria-hidden className="size-4" />
          Add a version
        </Button>
        <p className="tabular mt-2 text-center text-[13px] text-subtle">
          {paid ? (atLimit ? `${resumes.length} of ${limit} versions. Delete one to add another.` : `${resumes.length} of ${limit} versions`) : "More versions come with Pro"}
        </p>
      </ActionBar>
    </Screen>
  );
}
