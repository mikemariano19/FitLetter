import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { api, ApiError, getToken, TOKEN_KEY, type ApplicationPatch } from "../lib/api";
import { signOut } from "../lib/auth";
import { floatingTab, forgetViews, onHandoff, saveView, startingView, type FloatingMessage, type SavedView } from "../lib/floating";
import { useLetterEdits } from "../lib/letter-edits";
import { tidyUrl } from "../lib/any-page";
import type { IconClicked } from "../lib/job-pages";
import { onActiveTabChange, readActiveJob, type ActiveJob } from "../lib/job";
import { attentionCount, DAY, OPEN_APPLICATION_KEY, pingReminders } from "../lib/reminders";
import { scamFlags, type ScamFlag } from "../lib/scam";
import type { SentAnswer } from "./components/SentPrompt";
import type { Analysis, Application, ApplicationEvent, Draft, InterviewPrep, MessageKind, Messages, JobPost, PaidPlan, ParsedResume, PlanLimits, Resume, SimilarApplication, Tone, Usage, User } from "../lib/types";
import { Progress } from "./components/Progress";
import { TopBar } from "./components/TopBar";
import { Banner, Button, Screen } from "./components/ui";
import { usageLine } from "./lib";
import { ApplicationView } from "./screens/ApplicationView";
import { DraftView } from "./screens/DraftView";
import { Home } from "./screens/Home";
import { Match } from "./screens/Match";
import { Parsing } from "./screens/Parsing";
import { PasteJob, type JobText } from "./screens/PasteJob";
import { Review } from "./screens/Review";
import { Settings } from "./screens/Settings";
import { SignIn } from "./screens/SignIn";
import { Tracker } from "./screens/Tracker";
import { ResumeList } from "./screens/ResumeList";
import { Upgrade, type UpgradeReason } from "./screens/Upgrade";
import { Upload } from "./screens/Upload";

type View =
  | { name: "loading" }
  | { name: "offline"; message: string }
  | { name: "signIn" }
  | { name: "upload"; replacing: Resume | null; adding?: boolean; from?: View; error: string | null }
  | { name: "parsing"; fileName: string }
  | { name: "review"; id: string; error: string | null }
  | { name: "resumes"; error: string | null }
  | { name: "home"; justSaved?: boolean }
  /**
   * fromLetter: Back returns to the letter, which stays mounted so edits aren't lost.
   * standards: opened from the letter's "See them" link, at FitLetter's standards.
   */
  | { name: "settings"; fromLetter?: boolean; standards?: boolean }
  /** url: the page the text was found on; null when the user pastes it. */
  | { name: "paste"; error: string | null; start?: JobText; url?: string | null }
  | { name: "checking"; title: string | null }
  | { name: "match" }
  | { name: "draft" }
  | { name: "tracker" }
  | { name: "application"; id: string }
  | { name: "upgrade"; reason: UpgradeReason; from: View };

const message = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);

export function App() {
  const [view, setView] = useState<View>({ name: "loading" });
  const [user, setUser] = useState<User | null>(null);
  const [limits, setLimits] = useState<PlanLimits | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [contactEmail, setContactEmail] = useState<string | null>(null);
  // FR-6: every version; the default is what FitLetter uses unless the user picks another for a job.
  const [resumes, setResumes] = useState<Resume[]>([]);
  const resume = resumes.find((r) => r.isDefault) ?? resumes[0] ?? null;
  const [jobResumeId, setJobResumeId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const putResume = (r: Resume) =>
    setResumes((list) => {
      const rest = list.filter((x) => x.id !== r.id).map((x) => (r.isDefault ? { ...x, isDefault: false } : x));
      return [r, ...rest].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });

  // Job flow state
  const [activeJob, setActiveJob] = useState<ActiveJob | null>(null);
  const [jobError, setJobError] = useState<string | null>(null);
  const [job, setJob] = useState<JobPost | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  /** The letter on screen: one of `versions`, or the one just written. */
  const [draft, setDraft] = useState<Draft | null>(null);
  /** Saved letters for this job, newest first (up to the plan's letterVersions). */
  const [versions, setVersions] = useState<Draft[]>([]);
  /** What the post asks applicants to do, ticked off on the match or the letter. */
  const [stepsDone, setStepsDone] = useState<Record<number, boolean>>({});
  const toggleStep = (i: number, checked: boolean) => setStepsDone((d) => ({ ...d, [i]: checked }));
  /** Settings opened from the letter: where the letter was scrolled, to put it back on return. */
  const letterScroll = useRef<number | null>(null);
  const openSettingsFromLetter = (standards = false) => {
    letterScroll.current = window.scrollY;
    setView({ name: "settings", fromLetter: true, standards });
  };
  useLayoutEffect(() => {
    if (view.name === "settings") return;
    if (view.name === "draft" && letterScroll.current !== null) window.scrollTo(0, letterScroll.current);
    letterScroll.current = null;
  }, [view.name]);
  /** The user's own changes to letters, saved on this computer. */
  const letterEdits = useLetterEdits();
  const clearLetters = () => {
    setDraft(null);
    setVersions([]);
  };
  const [tone, setTone] = useState<Tone>("professional");
  const [drafting, setDrafting] = useState(false);
  const [streamText, setStreamText] = useState("");
  /** The letter is written and is being reviewed and fixed in the background. */
  const [checking, setChecking] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const draftReq = useRef(0);
  const [tweaksBusy, setTweaksBusy] = useState(false);
  const [tweaksError, setTweaksError] = useState<string | null>(null);

  // Tracker state (FR-16 to FR-18)
  const [applications, setApplications] = useState<Application[] | null>(null);
  const [trackerLimit, setTrackerLimit] = useState<number | null>(null);
  const [trackerError, setTrackerError] = useState<string | null>(null);
  const [trackerNote, setTrackerNote] = useState<"saving" | "saved" | "marking" | "applied" | "full" | "error" | null>(null);
  /** The tracker row the last copied letter saved to, for "Mark as applied". */
  const [savedAppId, setSavedAppId] = useState<string | null>(null);
  /** Scam warning signs in the job being matched (its text is only on hand at check time). */
  const [jobScam, setJobScam] = useState<ScamFlag[]>([]);
  const [letterText, setLetterText] = useState<string | null>(null);
  /** The open tracked job's messages and interview prep; messages null while loading. */
  const [appMessages, setAppMessages] = useState<Messages | null>(null);
  const [appPrep, setAppPrep] = useState<InterviewPrep | null>(null);
  const [appError, setAppError] = useState<string | null>(null);

  // Upgrade (FR-20, section 5.4)
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  /** Section 5.4 step 6: after opening checkout, watch for the plan change. Holds the plan snapshot to compare against. */
  const [checkoutPending, setCheckoutPending] = useState<{ paid: boolean; expires: string | null; status: string | null } | null>(null);
  const [justUpgraded, setJustUpgraded] = useState(false);

  const loadTracker = useCallback(async () => {
    setTrackerError(null);
    try {
      const res = await api.listApplications();
      setApplications(res.applications);
      setTrackerLimit(res.limit);
      pingReminders();
    } catch (err) {
      setTrackerError(message(err, "We couldn't load your applications. Please try again."));
    }
  }, []);

  // Tracked jobs like the one being looked at (before checking it, and on its match).
  const [pageSimilar, setPageSimilar] = useState<SimilarApplication[]>([]);
  const [matchSimilar, setMatchSimilar] = useState<SimilarApplication[]>([]);

  /** Brings back a match or letter, with the letters already written for it. */
  const restore = useCallback(async (saved: SavedView) => {
    const req = ++draftReq.current;
    const list = await api.draftVersions(saved.analysis.id).then(
      (r) => r.versions,
      () => [] as Draft[],
    );
    if (req !== draftReq.current) return;
    const shown = list.find((d) => d.id === saved.draftId) ?? list[0] ?? null;
    setJob(saved.job);
    setAnalysis(saved.analysis);
    setJobScam(saved.scam);
    setStepsDone(saved.stepsDone);
    setMatchSimilar([]);
    setTrackerNote(null);
    setDrafting(false);
    setChecking(false);
    setDraftError(null);
    setVersions(list);
    setDraft(shown);
    if (shown) setTone(shown.tone);
    setView(saved.view === "draft" && shown ? { name: "draft" } : { name: "match" });
  }, []);
  /** Nothing is saved until the start screen is settled, or opening at Home would forget what to bring back. */
  const [settled, setSettled] = useState(false);

  const loadSignedIn = useCallback(async () => {
    const me = await api.me();
    setUser(me.user);
    setLimits(me.limits);
    setUsage(me.usage);
    setContactEmail(me.contactEmail ?? null);
    const { resumes: list } = await api.listResumes();
    setResumes(list);
    // The tracker feeds Home's reminders and the duplicate check; it loads alongside.
    void loadTracker();
    const current = list.find((r) => r.isDefault) ?? list[0] ?? null;
    const saved = current?.reviewed ? await startingView(me.user.id) : null;
    setSettled(true);
    if (saved && list.some((r) => r.id === saved.analysis.resumeId)) return restore(saved);
    // FR-2: nothing else until there is a resume; an unreviewed default goes to review first (FR-5).
    setView(
      !current
        ? { name: "upload", replacing: null, error: null }
        : current.reviewed
          ? { name: "home" }
          : { name: "review", id: current.id, error: null },
    );
  }, [loadTracker, restore]);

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

  // Floating: keep what's open, so a page change or "Keep open at the side" carries on from it.
  const userId = user?.id ?? null;
  useEffect(() => {
    if (floatingTab === null || !settled || !userId) return;
    const showing = view.name === "settings" && view.fromLetter ? "draft" : view.name;
    if (showing === "home") void saveView(floatingTab, null).catch(() => undefined);
    else if ((showing === "match" || showing === "draft") && job && analysis)
      void saveView(floatingTab, { userId, view: showing, job, analysis, scam: jobScam, stepsDone, draftId: draft?.id ?? null }).catch(() => undefined);
  }, [settled, userId, view, job, analysis, jobScam, stepsDone, draft?.id]);

  // Floating: Esc closes it, unless something inside used the key.
  useEffect(() => {
    if (floatingTab === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      void chrome.tabs.sendMessage(floatingTab!, { type: "FITLETTER_FLOATING_HIDE" } satisfies FloatingMessage).catch(() => undefined);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Signed in or out in another open panel: start again the same way here.
  useEffect(() => {
    const onChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      const token = area === "local" ? changes[TOKEN_KEY] : undefined;
      if (token && !!token.oldValue !== !!token.newValue && !document.hasFocus()) window.location.reload();
    };
    chrome.storage.onChanged?.addListener(onChange);
    return () => chrome.storage.onChanged?.removeListener(onChange);
  }, []);

  // Side panel already open when the floating one moves over.
  const reloadEdits = letterEdits.reload;
  useEffect(() => {
    if (floatingTab !== null || !settled || !userId) return;
    return onHandoff(() => {
      void (async () => {
        const saved = await startingView(userId);
        await reloadEdits();
        if (saved) await restore(saved);
      })();
    });
  }, [settled, userId, restore, reloadEdits]);

  // A reminder notification was clicked: open that job once signed in (now, or when it changes while open).
  const signedIn = !!user && !!resume?.reviewed;
  useEffect(() => {
    if (!signedIn || floatingTab !== null) return; // the notification opens the side panel
    const take = async () => {
      const { [OPEN_APPLICATION_KEY]: id } = await chrome.storage.local.get(OPEN_APPLICATION_KEY);
      if (typeof id !== "string") return;
      await chrome.storage.local.remove(OPEN_APPLICATION_KEY);
      void openApplication(id);
    };
    void take();
    const onChange = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (changes[OPEN_APPLICATION_KEY]?.newValue) void take();
    };
    chrome.storage.onChanged?.addListener(onChange);
    return () => chrome.storage.onChanged?.removeListener(onChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  // Before a check is spent: has a job like the one on this page already gone out?
  const pageJob = activeJob?.status === "found" ? activeJob.job : null;
  const pageJobKey = pageJob ? `${pageJob.url}|${pageJob.title}` : null;
  useEffect(() => {
    setPageSimilar([]);
    if (!pageJob || !signedIn) return;
    let live = true;
    api
      .similar({ title: pageJob.title, company: pageJob.company, description: pageJob.description })
      .then((r) => live && setPageSimilar(r.similar))
      .catch(() => undefined); // a nice-to-have: never in the way
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageJobKey, signedIn]);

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

  // The toolbar icon, clicked on another site with this side panel open: read that page, leaving the last job if it's a different one.
  const iconClicked = useRef<(url: string | null) => void>(() => undefined);
  iconClicked.current = (url) => {
    if (onHome) return void refreshActiveJob();
    const done = view.name === "match" || (view.name === "draft" && !drafting && !checking);
    if (done && url && job?.url && tidyUrl(url) !== job.url) setView({ name: "home" });
  };
  useEffect(() => {
    if (floatingTab !== null) return;
    const listener = (message: IconClicked) => {
      if (message?.type !== "FITLETTER_ICON_CLICKED") return;
      void chrome.windows.getCurrent().then((w) => w.id === message.windowId && iconClicked.current(message.url));
    };
    chrome.runtime.onMessage?.addListener(listener);
    return () => chrome.runtime.onMessage?.removeListener(listener);
  }, []);

  async function upload(file: File, replacing: Resume | null, label?: string) {
    const { adding, from } = view.name === "upload" ? view : {};
    setView({ name: "parsing", fileName: file.name });
    try {
      // The server swaps the old resume out only after reading the new one.
      const { resume: fresh } = await api.uploadResume(file, { label, replaces: replacing?.id });
      if (replacing) {
        setResumes((list) => list.filter((r) => r.id !== replacing.id));
        if (jobResumeId === replacing.id) setJobResumeId(null);
        // Its matches and letters went with it.
        if (analysis?.resumeId === replacing.id) {
          setAnalysis(null);
          clearLetters();
        }
      }
      putResume(fresh);
      setView({ name: "review", id: fresh.id, error: null });
    } catch (err) {
      setView({ name: "upload", replacing, adding, from, error: message(err, "We couldn't read that file. Please try again.") });
    }
  }

  async function save(id: string, parsed: ParsedResume) {
    setSaving(true);
    try {
      const { resume: updated } = await api.updateResume(id, { parsed, reviewed: true });
      putResume(updated);
      // A changed resume needs a fresh match.
      if (analysis?.resumeId === id) {
        setAnalysis(null);
        clearLetters();
      }
      setView(resumes.length > 1 ? { name: "resumes", error: null } : { name: "home", justSaved: true });
    } catch (err) {
      setView({ name: "review", id, error: message(err, "We couldn't save your changes. Please try again.") });
    } finally {
      setSaving(false);
    }
  }

  async function resumeAction(fn: () => Promise<void>, fallback: string) {
    try {
      await fn();
      setView({ name: "resumes", error: null });
    } catch (err) {
      setView({ name: "resumes", error: message(err, fallback) });
      throw err;
    }
  }

  async function getTweaks() {
    if (!analysis) return;
    setTweaksBusy(true);
    setTweaksError(null);
    try {
      const res = await api.tweaks(analysis.id);
      setAnalysis(res.analysis);
    } catch (err) {
      if (err instanceof ApiError && err.code === "pro_only") return upgrade("tweaks");
      setTweaksError(message(err, "We couldn't suggest changes this time. Please try again."));
    } finally {
      setTweaksBusy(false);
    }
  }

  /** Answers to the employer's questions. Resolves with an error message, or null. */
  async function answerQuestions(body: { question?: string; redo?: string }): Promise<string | null> {
    if (!analysis) return null;
    try {
      const res = await api.answers(analysis.id, body);
      setAnalysis(res.analysis);
      return null;
    } catch (err) {
      return message(err, "We couldn't write that answer. Please try again.");
    }
  }

  async function removeAnswer(answerId: string): Promise<string | null> {
    if (!analysis) return null;
    try {
      const res = await api.removeAnswer(analysis.id, answerId);
      setAnalysis(res.analysis);
      return null;
    } catch (err) {
      return message(err, "We couldn't remove it. Please try again.");
    }
  }

  async function markTweak(tweakId: string, applied: boolean) {
    if (!analysis) return;
    // Optimistic: the checkbox answers at once; a failure puts it back.
    const before = analysis;
    setAnalysis({ ...analysis, tweaks: analysis.tweaks?.map((t) => (t.id === tweakId ? { ...t, applied } : t)) ?? null });
    try {
      await api.markTweak(analysis.id, tweakId, applied);
    } catch (err) {
      setAnalysis(before);
      setTweaksError(message(err, "We couldn't save that. Please try again."));
    }
  }

  /** FR-7/8 → FR-9: submit the job, then score it. */
  async function checkFit(input: Parameters<typeof api.submitJob>[0], from: "home" | "paste") {
    setJobError(null);
    setView({ name: "checking", title: input.title });
    setJobScam(scamFlags(input));
    try {
      const { job: saved } = await api.submitJob(input);
      setJob(saved);
      if (saved.id !== job?.id) setStepsDone({});
      setMatchSimilar([]);
      void api
        .similar({ jobPostId: saved.id })
        .then((r) => setMatchSimilar(r.similar))
        .catch(() => undefined);
      const picked = resumes.find((r) => r.id === jobResumeId && r.reviewed);
      const res = await api.analyze(saved.id, picked?.id);
      setAnalysis(res.analysis);
      setTweaksError(null);
      setUsage(res.usage);
      clearLetters();
      setDraftError(null);
      setView({ name: "match" });
      // Letters already written for this job stay reachable, without using a credit.
      // Skipped if the user has moved on, or a new letter started meanwhile.
      const req = ++draftReq.current;
      void api
        .draftVersions(res.analysis.id)
        .then(({ versions: list }) => {
          if (!list.length || req !== draftReq.current) return;
          setVersions(list);
          setDraft(list[0]);
          setTone(list[0].tone);
        })
        .catch(() => undefined);
    } catch (err) {
      if (err instanceof ApiError && err.code === "limit_reached") {
        return upgrade("checks", from === "paste" ? { name: "paste", error: null, start: input, url: input.url } : { name: "home" });
      }
      const msg = message(err, "We couldn't check this job. Please try again.");
      if (from === "paste") setView({ name: "paste", error: msg, start: input, url: input.url });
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
    setStreamText("");
    setChecking(false);
    setDraftError(null);
    setTrackerNote(null);
    setView({ name: "draft" });
    try {
      const res = await api.draft(
        analysis.id,
        nextTone,
        (soFar) => {
          if (req === draftReq.current) setStreamText(soFar);
        },
        (draftId, polished) => {
          // The reviewed and fixed letter replaces the one written on screen.
          if (polished) {
            const swap = (d: Draft) => (d.id === draftId ? polished : d);
            setVersions((vs) => vs.map(swap));
            setDraft((d) => (d ? swap(d) : d));
          }
          if (req === draftReq.current) setChecking(false);
        },
      );
      if (req !== draftReq.current) return;
      setChecking(true);
      setDraft(res.draft);
      setVersions(res.versions);
      setUsage(res.usage);
    } catch (err) {
      if (req !== draftReq.current) return;
      if (err instanceof ApiError && (err.code === "limit_reached" || err.code === "tone_locked")) {
        return upgrade(err.code === "tone_locked" ? "tone" : "drafts", draft ? { name: "draft" } : { name: "match" });
      }
      setDraftError(message(err, "We couldn't write the letter. Please try again."));
    } finally {
      if (req === draftReq.current) setDrafting(false);
    }
  }

  /** "My letter rules": saved on the account, used by every new letter. */
  async function saveRules(rules: string) {
    const res = await api.saveLetterRules(rules);
    setUser(res.user);
  }

  /** A rewrite (Humanize) saves the letter on the server and answers with the updated draft. Returns an error message, or null. */
  async function editDraft(call: () => Promise<{ draft: Draft }>): Promise<string | null> {
    try {
      const { draft: updated } = await call();
      setVersions((vs) => vs.map((v) => (v.id === updated.id ? updated : v)));
      setDraft((d) => (d?.id === updated.id ? updated : d));
      return null;
    } catch (err) {
      return message(err, "We couldn't do that. Please try again.");
    }
  }

  // The "you're Pro" note shows once, on the Home visit right after paying.
  useEffect(() => {
    if (view.name !== "home") setJustUpgraded(false);
  }, [view.name]);

  function upgrade(reason: UpgradeReason, from: View = view) {
    setCheckoutError(null);
    setView({ name: "upgrade", reason, from });
  }

  async function startCheckout(plan: PaidPlan) {
    setCheckoutBusy(true);
    setCheckoutError(null);
    try {
      const { url } = await api.startCheckout(plan);
      await chrome.tabs.create({ url });
      setCheckoutPending({ paid: !!user?.paid, expires: user?.planExpiresAt ?? null, status: user?.planStatus ?? null });
    } catch (err) {
      setCheckoutError(message(err, "We couldn't open the payment page. Please try again."));
    } finally {
      setCheckoutBusy(false);
    }
  }

  // Poll /api/me every 4 s for up to 15 minutes while a payment is open in another tab.
  useEffect(() => {
    if (!checkoutPending) return;
    const started = Date.now();
    const timer = window.setInterval(async () => {
      if (Date.now() - started > 15 * 60_000) return setCheckoutPending(null);
      try {
        const me = await api.me();
        const changed =
          me.user.paid !== checkoutPending.paid ||
          me.user.planExpiresAt !== checkoutPending.expires ||
          me.user.planStatus !== checkoutPending.status;
        if (!changed || !me.user.paid || me.user.planStatus === "past_due") return;
        setUser(me.user);
        setLimits(me.limits);
        setUsage(me.usage);
        setCheckoutPending(null);
        setJustUpgraded(true);
        setView({ name: "home" });
      } catch {
        /* keep trying quietly */
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [checkoutPending]);

  const onTrackerView = view.name === "tracker";
  useEffect(() => {
    if (onTrackerView) void loadTracker();
  }, [onTrackerView, loadTracker]);

  /** FR-16: the copy already happened; saving to the tracker never blocks it. */
  async function saveToTracker(text: string) {
    if (!draft) return;
    setTrackerNote("saving");
    try {
      const { application } = await api.saveApplication(draft.id, text);
      setSavedAppId(application.id);
      setApplications((rows) => (rows ? [application, ...rows.filter((r) => r.id !== application.id)] : rows));
      // Copied again after marking it applied: nothing more to ask.
      setTrackerNote(application.status === "drafted" ? "saved" : "applied");
    } catch (err) {
      setTrackerNote(err instanceof ApiError && err.code === "tracker_full" ? "full" : "error");
    }
  }

  /** Opens one tracked job, from the list, the calendar, a duplicate warning or a notification. */
  async function openApplication(id: string) {
    setAppError(null);
    setLetterText(null);
    setAppMessages(null);
    setAppPrep(null);
    setView({ name: "application", id });
    try {
      const res = await api.getApplication(id);
      setApplications((rows) => {
        const list = rows ?? [];
        return list.some((r) => r.id === id) ? list.map((r) => (r.id === id ? res.application : r)) : [res.application, ...list];
      });
      setLetterText(res.letterText);
      setAppMessages(res.messages);
      setAppPrep(res.prep);
    } catch (err) {
      setAppError(message(err, "We couldn't load this application. Please try again."));
    }
  }

  /** Saves a change to one tracked job and puts the server's copy in the list. */
  async function changeApplication(id: string, call: () => Promise<{ application: Application }>) {
    setAppError(null);
    try {
      const { application } = await call();
      setApplications((rows) => rows?.map((r) => (r.id === id ? application : r)) ?? rows);
      pingReminders();
    } catch (err) {
      setAppError(message(err, "We couldn't save that change. Please try again."));
      throw err;
    }
  }
  const patchApplication = (id: string, patch: ApplicationPatch) => changeApplication(id, () => api.updateApplication(id, patch));

  /** "Did you apply?": yes marks it Applied (and starts the follow-up reminder); not yet asks again tomorrow. */
  const answerSent = (a: Application, answer: SentAnswer) =>
    patchApplication(
      a.id,
      answer === "yes" ? { status: "applied" } : { confirmAt: answer === "later" ? new Date(Date.now() + DAY).toISOString() : null },
    );

  async function markSavedApplied() {
    if (!savedAppId) return;
    setTrackerNote("marking");
    try {
      await patchApplication(savedAppId, { status: "applied" });
      setTrackerNote("applied");
    } catch {
      setTrackerNote("saved");
    }
  }
  /** A follow-up or thank-you message for one tracked job. Resolves with an error message, or null. */
  async function writeMessage(id: string, kind: MessageKind): Promise<string | null> {
    try {
      const res = await api.writeMessage(id, kind);
      setAppMessages(res.messages);
      return null;
    } catch (err) {
      return message(err, "We couldn't write this message. Please try again.");
    }
  }

  async function prepareInterview(id: string): Promise<string | null> {
    try {
      const res = await api.prepareInterview(id);
      setAppPrep(res.prep);
      return null;
    } catch (err) {
      if (err instanceof ApiError && err.code === "pro_only") {
        upgrade("prep");
        return null;
      }
      return message(err, "We couldn't prepare this interview. Please try again.");
    }
  }

  const addEvent = (id: string, e: Omit<ApplicationEvent, "id">) => changeApplication(id, () => api.addEvent(id, e));
  const deleteEvent = (id: string, eventId: string) => changeApplication(id, () => api.deleteEvent(id, eventId));

  async function removeApplication(id: string) {
    setAppError(null);
    try {
      await api.deleteApplication(id);
      setApplications((rows) => rows?.filter((r) => r.id !== id) ?? rows);
      pingReminders();
      setView({ name: "tracker" });
    } catch (err) {
      setAppError(message(err, "We couldn't remove it. Please try again."));
      throw err;
    }
  }

  async function doSignOut() {
    await signOut();
    await letterEdits.clear();
    await forgetViews();
    setUser(null);
    setResumes([]);
    setJobResumeId(null);
    setJob(null);
    setAnalysis(null);
    clearLetters();
    setApplications(null);
    setPageSimilar([]);
    setMatchSimilar([]);
    pingReminders();
    setView({ name: "signIn" });
  }

  const goHome = () =>
    setView(
      resume
        ? resume.reviewed
          ? { name: "home" }
          : { name: "review", id: resume.id, error: null }
        : { name: "upload", replacing: null, error: null },
    );
  const back = (() => {
    switch (view.name) {
      case "settings":
        return view.fromLetter ? () => setView({ name: "draft" }) : goHome;
      case "paste":
      case "match":
      case "tracker":
      case "resumes":
        return goHome;
      case "application":
        return () => setView({ name: "tracker" });
      case "upgrade": {
        const from = view.from;
        return () => setView(from);
      }
      case "review":
        // A first resume must be checked before anything else (FR-2, FR-5).
        if (!resume?.reviewed) return undefined;
        return resumes.length > 1 ? () => setView({ name: "resumes", error: null }) : goHome;
      case "upload":
        if (view.adding) return () => setView({ name: "resumes", error: null });
        if (view.from) {
          const from = view.from;
          return () => setView(from);
        }
        return view.replacing ? goHome : undefined;
      case "draft":
        return () => setView({ name: "match" });
      default:
        return undefined;
    }
  })();

  const checksLine = usageLine(usage, "checks", limits?.matchChecks ?? null);
  const draftsLine = usageLine(usage, "drafts", limits?.drafts ?? null);
  // The resume a match was made with: the letter must use the same one.
  const analysisResume = (analysis && resumes.find((r) => r.id === analysis.resumeId)) ?? resume;
  const reviewedResumes = resumes.filter((r) => r.reviewed);
  const reviewing = view.name === "review" ? resumes.find((r) => r.id === view.id) : undefined;
  const busyView = view.name === "parsing" || view.name === "checking";
  const onboarding = ["loading", "offline", "signIn", "upload", "review"].includes(view.name);
  const inApp = !!user && !!resume?.reviewed && !busyView && !onboarding;
  const usageViews = ["home", "paste", "match", "draft", "tracker", "application"];

  return (
    <div className="flex min-h-screen flex-col overflow-clip">
      <TopBar
        user={user}
        usage={usage}
        limits={limits}
        showUsage={inApp && usageViews.includes(view.name)}
        onTracker={inApp && view.name !== "tracker" ? () => setView({ name: "tracker" }) : undefined}
        onUpgrade={inApp && view.name !== "upgrade" ? () => upgrade("browse") : undefined}
        onBack={back}
        alerts={applications ? attentionCount(applications) : 0}
        onSettings={user && view.name !== "settings" && !busyView ? () => (view.name === "draft" ? openSettingsFromLetter() : setView({ name: "settings" })) : undefined}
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
        <Upload
          replacing={view.replacing !== null}
          adding={!!view.adding}
          error={view.error}
          onFile={(f, label) => void upload(f, view.replacing, label)}
        />
      )}
      {view.name === "parsing" && <Parsing fileName={view.fileName} />}
      {view.name === "review" && reviewing && (
        <Review
          key={reviewing.updatedAt}
          resume={reviewing}
          saving={saving}
          error={view.error}
          onSave={(parsed) => save(reviewing.id, parsed)}
          onUpload={() => setView({ name: "upload", replacing: reviewing, from: { name: "review", id: reviewing.id, error: null }, error: null })}
          linkLimit={limits?.projectLinks ?? 2}
          onUpgrade={() => upgrade("projects")}
        />
      )}
      {view.name === "resumes" && (
        <ResumeList
          resumes={resumes}
          limit={limits?.resumeVersions ?? 1}
          paid={!!user?.paid}
          error={view.error}
          onEdit={(r) => setView({ name: "review", id: r.id, error: null })}
          onMakeDefault={(r) =>
            resumeAction(async () => {
              putResume((await api.updateResume(r.id, { isDefault: true })).resume);
            }, "We couldn't change your default. Please try again.")
          }
          onRename={(r, label) =>
            resumeAction(async () => {
              putResume((await api.updateResume(r.id, { label })).resume);
            }, "We couldn't rename it. Please try again.")
          }
          onDelete={(r) =>
            resumeAction(async () => {
              await api.deleteResume(r.id);
              // The server may hand the default to another version: read the list back.
              const { resumes: list } = await api.listResumes();
              setResumes(list);
              if (jobResumeId === r.id) setJobResumeId(null);
              if (analysis?.resumeId === r.id) {
                setAnalysis(null);
                clearLetters();
              }
            }, "We couldn't delete it. Please try again.")
          }
          onAdd={() => (user?.paid ? setView({ name: "upload", replacing: null, adding: true, error: null }) : upgrade("resumes"))}
        />
      )}
      {view.name === "home" && user && resume && (
        <Home
          user={user}
          resume={resume}
          justSaved={view.justSaved}
          justUpgraded={justUpgraded}
          onPlanAction={(to) => {
            setJustUpgraded(false);
            if (to === "settings") setView({ name: "settings" });
            else upgrade("browse");
          }}
          activeJob={activeJob}
          jobError={jobError}
          checksLine={checksLine}
          onCheck={() => activeJob?.status === "found" && void checkFit(activeJob.job, "home")}
          onPaste={() => {
            setJobError(null);
            setView({ name: "paste", error: null });
          }}
          onUseGuess={() => {
            if (activeJob?.status !== "guess") return;
            const { url, ...start } = activeJob.guess;
            setJobError(null);
            setView({ name: "paste", error: null, start, url });
          }}
          onRetryJob={() => void refreshActiveJob()}
          onEdit={() => setView({ name: "review", id: resume.id, error: null })}
          resumes={reviewedResumes}
          jobResumeId={jobResumeId}
          onJobResume={setJobResumeId}
          onVersions={() => setView({ name: "resumes", error: null })}
          onReplace={() => setView({ name: "upload", replacing: resume, error: null })}
          applications={applications}
          onTracker={() => setView({ name: "tracker" })}
          similar={pageSimilar}
          onOpenSimilar={(id) => void openApplication(id)}
          onSent={answerSent}
        />
      )}
      {view.name === "paste" && (
        <PasteJob
          error={view.error}
          usage={checksLine}
          start={view.start}
          found={!!view.url}
          onSubmit={(j) => void checkFit({ site: view.url ? "other" : "pasted", url: view.url ?? null, location: null, meta: {}, ...j }, "paste")}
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
      {view.name === "match" && job && analysis && analysisResume && (
        <Match
          job={job}
          analysis={analysis}
          resume={analysisResume.parsed}
          resumeLabel={resumes.length > 1 ? analysisResume.label : null}
          usage={draftsLine}
          paid={!!user?.paid}
          tweaksBusy={tweaksBusy}
          tweaksError={tweaksError}
          onTweaks={() => void getTweaks()}
          onMarkTweak={(t, applied) => void markTweak(t.id, applied)}
          onUpgrade={() => upgrade("tweaks")}
          onWrite={() => (draft ? setView({ name: "draft" }) : void writeDraft(tone))}
          similar={matchSimilar}
          onOpenSimilar={(id) => void openApplication(id)}
          scam={jobScam}
          onAnswer={answerQuestions}
          onRemoveAnswer={removeAnswer}
          stepsDone={stepsDone}
          onToggleStep={toggleStep}
        />
      )}
      {(view.name === "draft" || (view.name === "settings" && view.fromLetter)) && analysisResume && (
        <div className={view.name === "draft" ? "contents" : "hidden"}>
          <DraftView
            draft={draft}
            letterEdits={letterEdits}
            versions={versions}
            keep={limits?.letterVersions ?? 2}
            paid={!!user?.paid}
            onPickVersion={(v) => {
              if (drafting) return;
              setDraft(v);
              setTone(v.tone);
              setTrackerNote(null);
            }}
            resume={analysisResume.parsed}
            tones={limits?.tones ?? ["professional"]}
            tone={tone}
            busy={drafting}
            streaming={streamText}
            checking={checking}
            rules={user?.letterRules ?? ""}
            onSaveRules={saveRules}
            onSeeStandards={() => openSettingsFromLetter(true)}
            onHumanize={(id, mode, text) => editDraft(() => api.humanizeDraft(id, mode, text))}
            error={draftError}
            usage={draftsLine}
            onTone={(t) => void writeDraft(t)}
            onRegenerate={() => void writeDraft(tone)}
            onCopied={(text) => void saveToTracker(text)}
            tracker={trackerNote}
            onOpenTracker={() => setView({ name: "tracker" })}
            onUpgrade={() => upgrade("tone")}
            onMarkApplied={() => void markSavedApplied()}
            applySteps={job?.applySteps ?? []}
            stepsDone={stepsDone}
            onToggleStep={toggleStep}
          />
        </div>
      )}
      {view.name === "tracker" && (
        <Tracker
          applications={applications}
          limit={trackerLimit}
          error={trackerError}
          onOpen={(a) => void openApplication(a.id)}
          onRetry={() => void loadTracker()}
          onUpgrade={() => upgrade("tracker")}
          onFollowedUp={(a) => patchApplication(a.id, { followedUp: true })}
        />
      )}
      {view.name === "application" &&
        (() => {
          const a = applications?.find((r) => r.id === view.id);
          return a ? (
            <ApplicationView
              key={a.id}
              application={a}
              letterText={letterText}
              error={appError}
              onStatus={(status) => patchApplication(a.id, { status })}
              onSaveNotes={(notes) => patchApplication(a.id, { notes })}
              onRemove={() => removeApplication(a.id)}
              onFollowUp={(patch) => patchApplication(a.id, patch)}
              onAddEvent={(e) => addEvent(a.id, e)}
              onDeleteEvent={(eventId) => deleteEvent(a.id, eventId)}
              messages={appMessages}
              prep={appPrep}
              paid={!!user?.paid}
              onWriteMessage={(kind) => writeMessage(a.id, kind)}
              onPrepare={() => prepareInterview(a.id)}
              onUpgrade={() => upgrade("prep")}
            />
          ) : null;
        })()}
      {view.name === "upgrade" && (
        <Upgrade
          reason={view.reason}
          limits={limits}
          usage={usage}
          error={checkoutError}
          busy={checkoutBusy}
          waiting={!!checkoutPending}
          currentPlan={user?.paid ? user.plan : null}
          onContinue={(plan) => void startCheckout(plan)}
        />
      )}
      {view.name === "settings" && user && (
        <Settings
          user={user}
          showStandards={view.standards}
          onUpgrade={() => upgrade("browse")}
          onCancelPlan={async () => {
            const res = await api.cancelSubscription();
            setUser(res.user);
            setLimits(res.limits);
          }}
          onPayDue={async () => {
            const { url } = await api.payDue();
            await chrome.tabs.create({ url });
            setCheckoutPending({ paid: user.paid, expires: user.planExpiresAt, status: user.planStatus });
          }}
          onSignOut={() => void doSignOut()}
          contactEmail={contactEmail}
          onSaveRules={saveRules}
          onDownloadData={async () => {
            const { blob, fileName } = await api.exportData();
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = fileName;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 10_000);
          }}
          onDeleteAccount={async () => {
            await api.deleteAccount();
            await doSignOut();
          }}
        />
      )}
    </div>
  );
}
