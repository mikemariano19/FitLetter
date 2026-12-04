import { useState, type FormEvent } from "react";
import { ActionBar, Banner, Button, Screen, ScreenHeading, TextArea, TextField } from "../components/ui";

/** FR-8: paste a job description when the site isn't supported. */
export function PasteJob({
  error,
  usage,
  onSubmit,
}: {
  error: string | null;
  usage: string | null;
  onSubmit: (job: { title: string | null; company: string | null; description: string }) => void;
}) {
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");
  const short = description.trim().length < 80;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (short) return;
    onSubmit({ title: title.trim() || null, company: company.trim() || null, description: description.trim() });
  }

  return (
    <Screen>
      <form onSubmit={submit} className="flex flex-1 flex-col">
        <ScreenHeading title="Paste a job post">Copy the whole job description from the site and paste it here.</ScreenHeading>
        <div className="flex flex-col gap-3 px-4 pb-6">
          {error && <Banner>{error}</Banner>}
          <TextArea
            label="Job description"
            required
            rows={10}
            placeholder="Paste the job details: what you'd do, what they're looking for…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            hint={short && description.length > 0 ? "Paste the full description so we can find what they ask for." : undefined}
          />
          <TextField label="Job title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} />
          <TextField label="Company (optional)" value={company} onChange={(e) => setCompany(e.target.value)} />
        </div>
        <ActionBar>
          <Button type="submit" block disabled={short}>
            Check my fit
          </Button>
          {usage && <p className="mt-2 text-center text-[13px] text-subtle">{usage}</p>}
        </ActionBar>
      </form>
    </Screen>
  );
}
