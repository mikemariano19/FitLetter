import { ChevronDown, FileUp, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { api, ApiError } from "../../lib/api";
import type { Education, Experience, ParsedResume, Project, ReadProject, Resume } from "../../lib/types";
import { AtsAdvice } from "../components/AtsAdvice";
import { ActionBar, Banner, Button, IconButton, Screen, ScreenHeading, TextArea, TextField } from "../components/ui";

type Section = "basics" | "skills" | "experience" | "projects" | "education";

/** FR-5: review and correct the parsed resume before it is used. */
export function Review({
  resume,
  saving,
  error,
  onSave,
  onUpload,
  linkLimit,
  onUpgrade,
}: {
  resume: Resume;
  saving: boolean;
  error: string | null;
  onSave: (parsed: ParsedResume) => void;
  /** Fill this resume from a PDF instead of typing. */
  onUpload: () => void;
  /** Projects with a link the plan allows on one resume. */
  linkLimit: number;
  onUpgrade: () => void;
}) {
  const [data, setData] = useState<ParsedResume>(resume.parsed);
  const [dirty, setDirty] = useState(false);
  const linked = data.projects.filter((p) => p.url?.trim()).length;
  const [open, setOpen] = useState<Section | null>(resume.reviewed ? null : "skills");

  function update(next: ParsedResume) {
    setData(next);
    setDirty(true);
  }
  const toggle = (s: Section) => setOpen((cur) => (cur === s ? null : s));
  const empty = data.skills.length + data.experience.length + data.projects.length + data.education.length === 0;

  return (
    <Screen>
      <ScreenHeading title={resume.reviewed ? "Edit your resume" : "Check what we read"}>
        {resume.reviewed
          ? "Changes here apply to your next match and letter."
          : "Fix anything we got wrong. FitLetter uses only what you confirm here."}
      </ScreenHeading>

      <div className="flex flex-col gap-3 px-4 pb-6">
        {error && <Banner>{error}</Banner>}
        <section className="rounded-xl border border-line bg-surface p-4">
          <h2 className="text-[16px] font-semibold">{resume.reviewed ? "Have a newer resume?" : "Wrong file?"}</h2>
          <p className="mt-1 text-[14px] text-muted">
            Upload the PDF and we'll fill everything in for you. It replaces what's here{dirty ? ", including your unsaved changes" : ""}.
          </p>
          <Button variant="secondary" block className="mt-3" disabled={saving} onClick={onUpload}>
            <FileUp aria-hidden className="size-4 text-ube-600" />
            Upload resume
          </Button>
        </section>
        <AtsAdvice ats={resume.ats} />
        {empty && (
          <Banner tone="warn">
            We couldn't find skills, jobs, projects or schooling in this PDF. Add them below, or try a resume PDF with selectable text.
          </Banner>
        )}

        <Panel title="About you" count={null} open={open === "basics"} onToggle={() => toggle("basics")}>
          <div className="flex flex-col gap-3">
            <TextField label="Full name" value={data.name ?? ""} onChange={(e) => update({ ...data, name: e.target.value || null })} />
            <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
              <TextField label="Email" type="email" value={data.email ?? ""} onChange={(e) => update({ ...data, email: e.target.value || null })} />
              <TextField label="Phone" type="tel" value={data.phone ?? ""} onChange={(e) => update({ ...data, phone: e.target.value || null })} />
            </div>
            <TextField label="Location" value={data.location ?? ""} onChange={(e) => update({ ...data, location: e.target.value || null })} />
            <TextField
              label="Portfolio or profile link"
              type="url"
              inputMode="url"
              placeholder="https://yourportfolio.com"
              hint="Your main link: a portfolio, personal site, Behance or LinkedIn. Letters add it under your name."
              value={data.portfolioUrl ?? ""}
              onChange={(e) => update({ ...data, portfolioUrl: e.target.value || null })}
            />
            <TextArea label="Summary" value={data.summary ?? ""} onChange={(e) => update({ ...data, summary: e.target.value || null })} />
          </div>
        </Panel>

        <Panel title="Skills" count={data.skills.length} open={open === "skills"} onToggle={() => toggle("skills")}>
          <SkillsEditor skills={data.skills} onChange={(skills) => update({ ...data, skills })} />
        </Panel>

        <Panel title="Experience" count={data.experience.length} open={open === "experience"} onToggle={() => toggle("experience")}>
          <ListEditor
            items={data.experience}
            addLabel="Add a job"
            onChange={(experience) => update({ ...data, experience })}
            make={(id): Experience => ({ id, title: "", company: "", location: null, startDate: null, endDate: null, bullets: [] })}
            prefix="exp"
            summary={(e) => [e.title || "Untitled job", [e.company, dates(e.startDate, e.endDate)].filter(Boolean).join(" · ")]}
            render={(e, set) => (
              <>
                <TextField label="Job title" value={e.title} onChange={(ev) => set({ ...e, title: ev.target.value })} />
                <TextField label="Company" value={e.company} onChange={(ev) => set({ ...e, company: ev.target.value })} />
                <DateFields start={e.startDate} end={e.endDate} onChange={(startDate, endDate) => set({ ...e, startDate, endDate })} />
                <BulletsField bullets={e.bullets} onChange={(bullets) => set({ ...e, bullets })} />
              </>
            )}
          />
        </Panel>

        <Panel title="Projects & portfolio" count={data.projects.length} open={open === "projects"} onToggle={() => toggle("projects")}>
          <ListEditor
            items={data.projects}
            addLabel="Add a project or portfolio"
            onChange={(projects) => update({ ...data, projects })}
            make={(id): Project => ({ id, name: "", description: null, tech: [], bullets: [] })}
            prefix="proj"
            summary={(p) => [p.name || "Untitled project", p.tech.slice(0, 4).join(", ")]}
            render={(p, set) => (
              <>
                <ProjectLink
                  project={p}
                  linked={linked}
                  limit={linkLimit}
                  onChange={set}
                  onUpgrade={onUpgrade}
                />
                <TextField label="Project name" value={p.name} onChange={(ev) => set({ ...p, name: ev.target.value })} />
                <TextArea label="What it is" value={p.description ?? ""} onChange={(ev) => set({ ...p, description: ev.target.value || null })} />
                <TextField
                  label="Tools used"
                  hint="Separate with commas"
                  value={p.tech.join(", ")}
                  onChange={(ev) => set({ ...p, tech: splitList(ev.target.value) })}
                />
                <BulletsField bullets={p.bullets} onChange={(bullets) => set({ ...p, bullets })} />
              </>
            )}
          />
        </Panel>

        <Panel title="Education" count={data.education.length} open={open === "education"} onToggle={() => toggle("education")}>
          <ListEditor
            items={data.education}
            addLabel="Add a school"
            onChange={(education) => update({ ...data, education })}
            make={(id): Education => ({ id, school: "", degree: null, field: null, startDate: null, endDate: null })}
            prefix="edu"
            summary={(e) => [e.school || "Untitled school", [e.degree, e.field].filter(Boolean).join(", ")]}
            render={(e, set) => (
              <>
                <TextField label="School" value={e.school} onChange={(ev) => set({ ...e, school: ev.target.value })} />
                <TextField label="Degree" value={e.degree ?? ""} onChange={(ev) => set({ ...e, degree: ev.target.value || null })} />
                <TextField label="Field of study" value={e.field ?? ""} onChange={(ev) => set({ ...e, field: ev.target.value || null })} />
                <DateFields start={e.startDate} end={e.endDate} onChange={(startDate, endDate) => set({ ...e, startDate, endDate })} />
              </>
            )}
          />
        </Panel>
      </div>

      <ActionBar>
        {dirty && <p className="mb-2 text-center text-[13px] font-medium text-warn">You have unsaved changes</p>}
        <Button block loading={saving} onClick={() => onSave(clean(data))}>
          {resume.reviewed ? "Save changes" : "Looks right, save my resume"}
        </Button>
      </ActionBar>
    </Screen>
  );
}

function Panel({
  title,
  count,
  open,
  onToggle,
  children,
}: {
  title: string;
  count: number | null;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="rounded-xl border border-line bg-surface">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={onToggle}
          className="flex min-h-13 w-full items-center gap-3 rounded-xl px-4 text-left transition-colors duration-150 hover:bg-ube-50"
        >
          <span className="text-[16px] font-semibold">{title}</span>
          {count !== null && (
            <span className="tabular rounded-full bg-ube-50 px-2 py-0.5 text-[13px] font-semibold text-ube-700">{count}</span>
          )}
          <ChevronDown
            aria-hidden
            className={`ml-auto size-5 text-subtle transition-transform duration-200 ease-out ${open ? "rotate-180" : ""}`}
          />
        </button>
      </h2>
      <div id={id} hidden={!open} className="border-t border-line px-4 py-4">
        {children}
      </div>
    </section>
  );
}

function SkillsEditor({ skills, onChange }: { skills: string[]; onChange: (s: string[]) => void }) {
  const [draft, setDraft] = useState("");
  function add() {
    const next = splitList(draft).filter((s) => !skills.some((k) => k.toLowerCase() === s.toLowerCase()));
    if (next.length) onChange([...skills, ...next]);
    setDraft("");
  }
  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      add();
    }
  }
  return (
    <div className="flex flex-col gap-3">
      {skills.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {skills.map((s) => (
            <li key={s} className="flex items-center rounded-full border border-ube-200 bg-ube-50 pl-2.5 text-[13px] text-ube-800">
              {s}
              <button
                type="button"
                aria-label={`Remove ${s}`}
                onClick={() => onChange(skills.filter((k) => k !== s))}
                className="relative grid size-7 place-items-center rounded-full text-ube-700 transition-colors after:absolute after:-inset-0.5 after:content-[''] hover:bg-ube-100"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-muted">No skills yet. Add the ones your resume mentions.</p>
      )}
      <div className="flex items-end gap-2">
        <TextField
          className="flex-1"
          label="Add a skill"
          placeholder="e.g. Canva, Bookkeeping"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
        />
        <Button variant="secondary" onClick={add} disabled={!draft.trim()}>
          Add
        </Button>
      </div>
    </div>
  );
}

function ListEditor<T extends { id: string }>({
  items,
  onChange,
  make,
  prefix,
  addLabel,
  summary,
  render,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  make: (id: string) => T;
  prefix: string;
  addLabel: string;
  summary: (item: T) => [string, string];
  render: (item: T, set: (item: T) => void) => ReactNode;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const set = (item: T) => onChange(items.map((i) => (i.id === item.id ? item : i)));

  function add() {
    const used = new Set(items.map((i) => i.id));
    let n = items.length + 1;
    while (used.has(`${prefix}-${n}`)) n++;
    const item = make(`${prefix}-${n}`);
    onChange([...items, item]);
    setEditing(item.id);
  }

  return (
    <div className="-mx-4 -mt-4 flex flex-col">
      {items.map((item) => {
        const [title, sub] = summary(item);
        const isOpen = editing === item.id;
        return (
          <div key={item.id} className={`border-b border-line transition-colors duration-150 ${isOpen ? "bg-ube-50" : ""}`}>
            <div className="flex items-center gap-1 pr-1 pl-4">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setEditing(isOpen ? null : item.id)}
                className="min-h-12 min-w-0 flex-1 py-2 text-left"
              >
                <span className="block truncate text-[15px] font-semibold">{title}</span>
                {sub && <span className="block truncate text-[13px] text-muted">{sub}</span>}
              </button>
              <IconButton label={`Remove ${title}`} onClick={() => onChange(items.filter((i) => i.id !== item.id))}>
                <Trash2 aria-hidden className="size-4.5" />
              </IconButton>
            </div>
            {isOpen && <div className="flex flex-col gap-3 px-4 pt-1 pb-4">{render(item, set)}</div>}
          </div>
        );
      })}
      <Button variant="ghost" className="mx-2 mt-2 self-start" onClick={add}>
        <Plus aria-hidden className="size-4" />
        {addLabel}
      </Button>
    </div>
  );
}

/** Merges what was read from a link into what the user already typed: their words win. */
function mergeRead(p: Project, r: ReadProject): Project {
  const has = (list: string[], s: string) => list.some((x) => x.trim().toLowerCase() === s.trim().toLowerCase());
  const tech = [...p.tech];
  for (const t of r.tech) if (!has(tech, t)) tech.push(t);
  const kept = p.bullets.filter((b) => b.trim());
  return {
    ...p,
    url: r.url ?? p.url ?? null,
    name: p.name.trim() ? p.name : r.name,
    description: p.description?.trim() ? p.description : r.description,
    tech,
    bullets: [...kept, ...r.bullets.filter((b) => !has(kept, b))],
  };
}

/** Errors where reading the page itself failed, so pasting its text is the way forward. */
const PASTE_INSTEAD = new Set(["link_blocked", "link_thin", "link_unreadable", "link_not_project"]);

/**
 * A project's link (a portfolio or any published work) or, for sites that block
 * us and work that isn't online, its text pasted in. "Read it" fills in what the
 * work is, the tools used and what it shows, for the user to check.
 */
function ProjectLink({
  project,
  linked,
  limit,
  onChange,
  onUpgrade,
}: {
  project: Project;
  linked: number;
  limit: number;
  onChange: (p: Project) => void;
  onUpgrade: () => void;
}) {
  const [reading, setReading] = useState<"link" | "text" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filled, setFilled] = useState<"link" | "text" | null>(null);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const url = project.url ?? "";
  const hasLink = !!url.trim();
  const canLink = hasLink || linked < limit;

  async function read(from: "link" | "text") {
    setReading(from);
    setError(null);
    setFilled(null);
    try {
      const { project: r } = await api.readProject(from === "link" ? { url } : { url: hasLink ? url : null, text: pasted });
      onChange(mergeRead(project, r));
      setFilled(from);
      if (from === "text") {
        setPasting(false);
        setPasted("");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't read that. Please try again.");
      if (from === "link" && err instanceof ApiError && PASTE_INSTEAD.has(err.code)) setPasting(true);
    } finally {
      setReading(null);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {canLink ? (
        <>
          <div className="flex items-end gap-2">
            <TextField
              className="flex-1"
              label="Link"
              type="url"
              inputMode="url"
              placeholder="https://yourportfolio.com"
              value={url}
              onChange={(e) => {
                setFilled(null);
                setError(null);
                onChange({ ...project, url: e.target.value || null });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && hasLink && !reading) {
                  e.preventDefault();
                  void read("link");
                }
              }}
            />
            <Button variant="secondary" loading={reading === "link"} disabled={!hasLink || !!reading} onClick={() => void read("link")}>
              {reading !== "link" && <Sparkles aria-hidden className="size-4" />}
              Read it
            </Button>
          </div>
          <p className="text-[13px] text-subtle">
            Your portfolio site or any published work: a website, an online shop, an app, an article. FitLetter reads it so your letters can
            point to it. <span className="tabular">{linked} of {limit} linked.</span>
          </p>
        </>
      ) : (
        <p className="rounded-lg bg-ube-50 px-3 py-2.5 text-[13px] text-ube-800">
          You've linked {linked} of {limit} projects.{" "}
          {limit < 5 ? (
            <>
              Remove a link from another project, or{" "}
              <button type="button" onClick={onUpgrade} className="font-semibold underline underline-offset-2">
                go Pro to link up to 5
              </button>
              . You can still paste text about this one below.
            </>
          ) : (
            "Remove a link from another project to add one here. You can still paste text about this one below."
          )}
        </p>
      )}

      {error && <Banner>{error}</Banner>}

      {pasting || !canLink ? (
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-3">
          <TextArea
            label="Paste the text instead"
            hint="Copy the text from your Behance, Canva, Drive or LinkedIn page, or describe the work: what you made, who it was for, the tools you used."
            rows={5}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
          />
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" loading={reading === "text"} disabled={!pasted.trim() || !!reading} onClick={() => void read("text")}>
              {reading !== "text" && <Sparkles aria-hidden className="size-3.5" />}
              Read text
            </Button>
            {canLink && (
              <Button size="sm" variant="ghost" onClick={() => setPasting(false)}>
                Cancel
              </Button>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setPasting(true)}
          className="self-start text-[13px] font-medium text-ube-700 underline-offset-4 hover:underline"
        >
          Site won't open, or no link? Paste the text instead
        </button>
      )}

      {filled && (
        <Banner tone="ok">
          Filled in from the {filled === "link" ? "link" : "text"}. Check each line and keep only what you did yourself.
        </Banner>
      )}
    </div>
  );
}

function DateFields({
  start,
  end,
  onChange,
}: {
  start: string | null;
  end: string | null;
  onChange: (start: string | null, end: string | null) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <TextField label="Start" placeholder="Jan 2022" value={start ?? ""} onChange={(e) => onChange(e.target.value || null, end)} />
      <TextField label="End" placeholder="Present" value={end ?? ""} onChange={(e) => onChange(start, e.target.value || null)} />
    </div>
  );
}

function BulletsField({ bullets, onChange }: { bullets: string[]; onChange: (b: string[]) => void }) {
  return (
    <TextArea
      label="What you did"
      hint="One point per line"
      rows={Math.max(4, bullets.length + 1)}
      value={bullets.join("\n")}
      onChange={(e) => onChange(e.target.value.split("\n"))}
    />
  );
}

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function dates(start: string | null, end: string | null): string {
  if (!start && !end) return "";
  return `${start ?? "?"} – ${end ?? "?"}`;
}

/** Trim blank bullets and empty entries before saving. */
function clean(d: ParsedResume): ParsedResume {
  const bullets = (b: string[]) => b.map((x) => x.trim()).filter(Boolean);
  return {
    ...d,
    portfolioUrl: d.portfolioUrl?.trim() || null,
    experience: d.experience.filter((e) => e.title.trim() || e.company.trim()).map((e) => ({ ...e, bullets: bullets(e.bullets) })),
    projects: d.projects.filter((p) => p.name.trim()).map((p) => ({ ...p, url: p.url?.trim() || null, bullets: bullets(p.bullets) })),
    education: d.education.filter((e) => e.school.trim()),
  };
}
