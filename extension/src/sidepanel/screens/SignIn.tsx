import { MailCheck } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, WEB_URL } from "../../lib/api";
import { cancelEmailSignIn, getPendingEmailSignIn, pollEmailSignIn, signInWithGoogle, startEmailSignIn } from "../../lib/auth";
import type { User } from "../../lib/types";
import { Banner, Button, Screen, ScreenHeading, TextField } from "../components/ui";

const POLL_MS = 3000;

export function SignIn({ onSignedIn }: { onSignedIn: (user: User) => void }) {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState<{ requestId: string; email: string } | null>(null);
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const onSignedInRef = useRef(onSignedIn);
  onSignedInRef.current = onSignedIn;

  // Resume waiting for a link sent before the panel was closed.
  useEffect(() => {
    void getPendingEmailSignIn().then((p) => p && setPending(p));
  }, []);

  useEffect(() => {
    if (!pending) return;
    let stopped = false;
    const tick = async () => {
      try {
        const user = await pollEmailSignIn(pending.requestId);
        if (user && !stopped) onSignedInRef.current(user);
      } catch (err) {
        if (stopped) return;
        await cancelEmailSignIn();
        setPending(null);
        setError(err instanceof ApiError ? err.message : "The sign-in link expired. Please request a new one.");
      }
    };
    const id = window.setInterval(() => void tick(), POLL_MS);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  }, [pending]);

  async function google() {
    setError(null);
    setBusy("google");
    try {
      onSignedIn(await signInWithGoogle());
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(
        /cancel|did not approve|not approve/i.test(message)
          ? "Google sign-in was cancelled."
          : err instanceof ApiError
            ? err.message
            : "Google sign-in didn't work. Try again, or use your email instead.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function sendLink(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy("email");
    try {
      await startEmailSignIn(email);
      setPending(await getPendingEmailSignIn());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't send the link. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  if (pending) {
    return (
      <Screen>
        <div className="flex flex-1 flex-col items-center px-6 pt-14 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-ube-50 text-ube-600">
            <MailCheck aria-hidden className="size-7" />
          </div>
          <h1 className="mt-5 text-[22px] font-bold tracking-[-0.01em]">Check your email</h1>
          <p className="mt-2 text-muted text-pretty" aria-live="polite">
            We sent a sign-in link to <strong className="font-semibold text-ink">{pending.email}</strong>. Open it on this computer, and
            this panel signs you in by itself.
          </p>
          <p className="mt-4 text-[13px] text-subtle">The link works for 15 minutes. Check your spam folder if it's not there.</p>
          <Button
            variant="ghost"
            className="mt-6"
            onClick={async () => {
              await cancelEmailSignIn();
              setPending(null);
            }}
          >
            Use a different email
          </Button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeading title="Write cover letters that fit, from your own resume">
        Sign in to save your resume and use it on every job post.
      </ScreenHeading>
      <div className="flex flex-col gap-4 px-4 pb-6">
        {error && <Banner>{error}</Banner>}
        <Button variant="secondary" block loading={busy === "google"} disabled={busy !== null} onClick={google}>
          {busy !== "google" && <GoogleIcon />}
          Continue with Google
        </Button>
        <div className="flex items-center gap-3 text-[13px] text-subtle" aria-hidden>
          <span className="h-px flex-1 bg-line" />
          or
          <span className="h-px flex-1 bg-line" />
        </div>
        <form onSubmit={sendLink} className="flex flex-col gap-3">
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" block loading={busy === "email"} disabled={busy !== null}>
            Email me a sign-in link
          </Button>
        </form>
        <p className="text-[13px] leading-relaxed text-subtle">
          We only read the job post you're viewing, and only when this panel is open. Your data is never sold or used to train AI.
        </p>
        <p className="text-[13px] leading-relaxed text-subtle">
          By continuing, you agree to our{" "}
          <a href={`${WEB_URL}/terms`} target="_blank" rel="noreferrer" className="relative font-semibold text-ube-700 underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-3">
            Terms
          </a>{" "}
          and{" "}
          <a href={`${WEB_URL}/privacy`} target="_blank" rel="noreferrer" className="relative font-semibold text-ube-700 underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-3">
            Privacy policy
          </a>
          .
        </p>
      </div>
    </Screen>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-[18px]">
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.63h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.8z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.29 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4.01-3.1z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.44-3.44A11.97 11.97 0 0 0 12 0 12 12 0 0 0 1.28 6.61l4.01 3.1C6.23 6.86 8.88 4.75 12 4.75z" />
    </svg>
  );
}
