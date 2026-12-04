import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, getToken } from "../lib/api";
import { signOut } from "../lib/auth";
import { onActiveTabChange, readActiveJob, type ActiveJob } from "../lib/job";
import type { Analysis, Draft, JobPost, ParsedResume, PlanLimits, Resume, Tone, Usage, User } from "../lib/types";
import { Progress } from "./components/Progress";
import { TopBar } from "./components/TopBar";
import { Banner, Button, Screen } from "./components/ui";
import { usageLine } from "./lib";
import { DraftView } from "./screens/DraftView";
import { Home } from "./screens/Home";
import { Match } from "./screens/Match";
import { Parsing } from "./screens/Parsing";
import { PasteJob } from "./screens/PasteJob";
import { Review } from "./screens/Review";
import { Settings } from "./screens/Settings";
import { SignIn } from "./screens/SignIn";
import { Upload } from "./screens/Upload";

type View =
  | { name: "loading" }
  | { name: "offline"; message: string }
  | { name: "signIn" }
  | { name: "upload"; replacing: Resume | null; error: string | null }
  | { name: "parsing"; fileName: string }
  | { name: "review"; error: string | null }
  | { name: "home"; justSaved?: boolean }
  | { name: "settings" }
  | { name: "paste"; error: string | null }
  | { name: "checking"; title: string | null }
  | { name: "match" }
  | { name: "draft" };

const message = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);

export function App() {
  const [view, setView] = useState<View>({ name: "loading" });
  const [user, setUser] = useState<User | null>(null);
  const [limits, setLimits] = useState<PlanLimits | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [resume, setResume] = useState<Resume | null>(null);
  const [saving, setSaving] = useState(false);

  // Job flow state
  const [activeJob, setActiveJob] = useState<ActiveJob | null>(null);
  const [jobError, setJobError] = useState<string | null>(null);
  const [job, setJob] = useState<JobPost | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [tone, setTone] = useState<Tone>("professional");
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const draftReq = useRef(0);

  const loadSignedIn = useCallback(async () => {
    const me = await api.me();
    setUser(me.user);
    setLimits(me.limits);
    setUsage(me.usage);
    const { resumes } = await api.listResumes();
    const current = resumes.find((r) => r.isDefault) ?? resumes[0] ?? null;
    setResume(current);
    // FR-2: nothing else until there is a resume; unreviewed resumes go to review first (FR-5).
    setView(!current ? { name: "upload", replacing: null, error: null } : current.reviewed ? { name: "home" } : { name: "review", error: null });
  }, []);

  const boot = useCallback(async () => {
    setView({ name: "loading" });
    if (!(await getToken())) return setView({ name: "signIn" });
    try {
      await loadSignedIn();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return setView({ name: "signIn" });
      setView({ name: "offline", message: message(err, "Something went wrong. Please try again.") });
    }
  }, [loadSignedIn]);

  useEffect(() => {
    void boot();
  }, [boot]);

  // Read the job in the active tab while Home is showing, and follow tab switches.
  const refreshActiveJob = useCallback(async () => {
    try {
      setActiveJob(await readActiveJob());
    } catch {
      setActiveJob({ status: "unsupported" });
    }
  }, []);
  const onHome = view.name === "home";
  useEffect(() => {
    if (!onHome) return;
    void refreshActiveJob();
    return onActiveTabChange(() => void refreshActiveJob());
  }, [onHome, refreshActiveJob]);

  async function upload(file: File, replacing: Resume | null) {
    setView({ name: "parsing", fileName: file.name });
    try {
      // Free keeps one resume: replacing removes the old one first.
      if (replacing) await api.deleteResume(replacing.id);
      const { resume: created } = await api.uploadResume(file, replacing?.label);
      setResume(created);
      setView({ name: "review", error: null });
    } catch (err) {
      if (replacing) setResume(null);
      setView({ name: "upload", replacing: null, error: message(err, "We couldn't read that file. Please try again.") });
    }
  }

  async function save(parsed: ParsedResume) {
    if (!resume) return;
    setSaving(true);
    try {
      const { resume: updated } = await api.updateResume(resume.id, { parsed, reviewed: true });
      setResume(updated);
      setAnalysis(null);
      setDraft(null);
      setView({ name: "home", justSaved: true });
    } catch (err) {
      setView({ name: "review", error: message(err, "We couldn't save your changes. Please try again.") });
    } finally {
      setSaving(false);
    }
  }

  /** FR-7/8 → FR-9: submit the job, then score it. */
  async function checkFit(input: Parameters<typeof api.submitJob>[0], from: "home" | "paste") {
    setJobError(null);
    setView({ name: "checking", title: input.title });
    try {
      const { job: saved } = await api.submitJob(input);
      setJob(saved);
      const res = await api.analyze(saved.id);
      setAnalysis(res.analysis);
      setUsage(res.usage);
      setDraft(null);
      setDraftError(null);
      setView({ name: "match" });
    } catch (err) {
      const msg = message(err, "We couldn't check this job. Please try again.");
      if (from === "paste") setView({ name: "paste", error: msg });
      else {
        setJobError(msg);
        setView({ name: "home" });
      }
    }
  }

  async function writeDraft(nextTone: Tone) {
    if (!analysis) return;
    const req = ++draftReq.current;
    setTone(nextTone);
    setDrafting(true);
    setDraftError(null);
    setView({ name: "draft" });
    try {
      const res = await api.draft(analysis.id, nextTone);
      if (req !== draftReq.current) return;
      setDraft(res.draft);
      setUsage(res.usage);
    } catch (err) {
      if (req !== draftReq.current) return;
      setDraftError(message(err, "We couldn't write the letter. Please try again."));
    } finally {
      if (req === draftReq.current) setDrafting(false);
    }
  }

  async function doSignOut() {
    await signOut();
    setUser(null);
    setResume(null);
    setJob(null);
    setAnalysis(null);
    setDraft(null);
    setView({ name: "signIn" });
  }

  const goHome = () =>
    setView(resume ? (resume.reviewed ? { name: "home" } : { name: "review", error: null }) : { name: "upload", replacing: null, error: null });
  const back = (() => {
    switch (view.name) {
      case "settings":
      case "paste":
      case "match":
        return goHome;
      case "review":
        return resume?.reviewed ? goHome : undefined;
      case "upload":
        return view.replacing ? goHome : undefined;
      case "draft":
        return () => setView({ name: "match" });
      default:
        return undefined;
    }
  })();

  const checksLine = usageLine(usage, "checks", limits?.matchChecks ?? null);
  const draftsLine = usageLine(usage, "drafts", limits?.drafts ?? null);
  const busyView = view.name === "parsing" || view.name === "checking";

  return (
    <div className="flex min-h-screen flex-col overflow-clip">
      <TopBar
        user={user}
        onBack={back}
        onSettings={user && view.name !== "settings" && !busyView ? () => setView({ name: "settings" }) : undefined}
      />
      {view.name === "loading" && (
        <div className="grid flex-1 place-items-center" role="status">
          <Loader2 aria-hidden className="size-6 animate-spin text-ube-500" />
          <span className="sr-only">Loading</span>
        </div>
      )}
      {view.name === "offline" && (
        <Screen className="gap-4 px-4 pt-6">
          <Banner>{view.message}</Banner>
          <Button variant="secondary" onClick={() => void boot()}>
            Try again
          </Button>
        </Screen>
      )}
      {view.name === "signIn" && <SignIn onSignedIn={() => void loadSignedIn().catch(() => void boot())} />}
      {view.name === "upload" && (
        <Upload replacing={view.replacing !== null} error={view.error} onFile={(f) => void upload(f, view.replacing)} />
      )}
      {view.name === "parsing" && <Parsing fileName={view.fileName} />}
      {view.name === "review" && resume && <Review key={resume.updatedAt} resume={resume} saving={saving} error={view.error} onSave={save} />}
      {view.name === "home" && user && resume && (
        <Home
          user={user}
          resume={resume}
          justSaved={view.justSaved}
          activeJob={activeJob}
          jobError={jobError}
          checksLine={checksLine}
          onCheck={() => activeJob?.status === "found" && void checkFit(activeJob.job, "home")}
          onPaste={() => {
            setJobError(null);
            setView({ name: "paste", error: null });
          }}
          onRetryJob={() => void refreshActiveJob()}
          onEdit={() => setView({ name: "review", error: null })}
          onReplace={() => setView({ name: "upload", replacing: resume, error: null })}
        />
      )}
      {view.name === "paste" && (
        <PasteJob
          error={view.error}
          usage={checksLine}
          onSubmit={(j) => void checkFit({ site: "pasted", url: null, location: null, meta: {}, ...j }, "paste")}
        />
      )}
      {view.name === "checking" && (
        <Progress
          title="Checking your fit"
          subtitle={view.title ?? undefined}
          steps={["Reading the job post", "Listing what they ask for", "Matching it to your resume"]}
          note="This usually takes 10 to 20 seconds."
        />
      )}
      {view.name === "match" && job && analysis && resume && (
        <Match job={job} analysis={analysis} resume={resume.parsed} usage={draftsLine} onWrite={() => (draft ? setView({ name: "draft" }) : void writeDraft(tone))} />
      )}
      {view.name === "draft" && resume && (
        <DraftView
          draft={draft}
          resume={resume.parsed}
          tones={limits?.tones ?? ["professional"]}
          tone={tone}
          busy={drafting}
          error={draftError}
          usage={draftsLine}
          onTone={(t) => void writeDraft(t)}
          onRegenerate={() => void writeDraft(tone)}
          onCopied={() => {
            /* FR-16 (save to tracker as Drafted) arrives with the tracker in milestone 3. */
          }}
        />
      )}
      {view.name === "settings" && user && (
        <Settings
          user={user}
          onSignOut={() => void doSignOut()}
          onDeleteAccount={async () => {
            await api.deleteAccount();
            await doSignOut();
          }}
        />
      )}
    </div>
  );
}
