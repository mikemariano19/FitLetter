import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, getToken } from "../lib/api";
import { signOut } from "../lib/auth";
import type { ParsedResume, Resume, User } from "../lib/types";
import { TopBar } from "./components/TopBar";
import { Banner, Button, Screen } from "./components/ui";
import { Home } from "./screens/Home";
import { Parsing } from "./screens/Parsing";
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
  | { name: "settings" };

const message = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);

export function App() {
  const [view, setView] = useState<View>({ name: "loading" });
  const [user, setUser] = useState<User | null>(null);
  const [resume, setResume] = useState<Resume | null>(null);
  const [saving, setSaving] = useState(false);

  const loadSignedIn = useCallback(async (knownUser?: User) => {
    const u = knownUser ?? (await api.me()).user;
    setUser(u);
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

  async function upload(file: File, replacing: Resume | null) {
    setView({ name: "parsing", fileName: file.name });
    try {
      // Free keeps one resume: replacing removes the old one first (data on it is re-read from the new PDF).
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
      setView({ name: "home", justSaved: true });
    } catch (err) {
      setView({ name: "review", error: message(err, "We couldn't save your changes. Please try again.") });
    } finally {
      setSaving(false);
    }
  }

  async function doSignOut() {
    await signOut();
    setUser(null);
    setResume(null);
    setView({ name: "signIn" });
  }

  const goHome = () => setView(resume ? (resume.reviewed ? { name: "home" } : { name: "review", error: null }) : { name: "upload", replacing: null, error: null });
  const back =
    view.name === "settings" || (view.name === "review" && resume?.reviewed) || (view.name === "upload" && view.replacing)
      ? goHome
      : undefined;

  return (
    <div className="flex min-h-screen flex-col overflow-clip">
      <TopBar
        user={user}
        onBack={back}
        onSettings={user && view.name !== "settings" && view.name !== "parsing" ? () => setView({ name: "settings" }) : undefined}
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
      {view.name === "signIn" && <SignIn onSignedIn={(u) => void loadSignedIn(u).catch(() => void boot())} />}
      {view.name === "upload" && (
        <Upload replacing={view.replacing !== null} error={view.error} onFile={(f) => void upload(f, view.replacing)} />
      )}
      {view.name === "parsing" && <Parsing fileName={view.fileName} />}
      {view.name === "review" && resume && <Review key={resume.updatedAt} resume={resume} saving={saving} error={view.error} onSave={save} />}
      {view.name === "home" && user && resume && (
        <Home
          user={user}
          resume={resume}
          onEdit={() => setView({ name: "review", error: null })}
          onReplace={() => setView({ name: "upload", replacing: resume, error: null })}
          justSaved={view.justSaved}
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
