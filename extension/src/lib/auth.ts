import { api, setToken } from "./api";
import type { User } from "./types";

/** FR-1: Google sign-in through Chrome's account, verified by the backend. */
export async function signInWithGoogle(): Promise<User> {
  const { token: googleToken } = await chrome.identity.getAuthToken({ interactive: true });
  if (!googleToken) throw new Error("Google sign-in was cancelled.");
  try {
    const { token, user } = await api.signInWithGoogle(googleToken);
    await setToken(token);
    return user;
  } catch (err) {
    // A stale cached Google token is the usual cause; drop it so the next try fetches a fresh one.
    await chrome.identity.removeCachedAuthToken({ token: googleToken });
    throw err;
  }
}

const PENDING_KEY = "pendingEmailLogin";

/** FR-1: email magic link. The requestId is kept in storage so closing the panel doesn't lose it. */
export async function startEmailSignIn(email: string): Promise<void> {
  const { requestId, expiresInSeconds } = await api.startEmailSignIn(email);
  await chrome.storage.local.set({
    [PENDING_KEY]: { requestId, email, expiresAt: Date.now() + expiresInSeconds * 1000 },
  });
}

export async function getPendingEmailSignIn(): Promise<{ requestId: string; email: string; expiresAt: number } | null> {
  const { [PENDING_KEY]: pending } = await chrome.storage.local.get(PENDING_KEY);
  if (!pending || typeof pending !== "object") return null;
  const p = pending as { requestId: string; email: string; expiresAt: number };
  if (p.expiresAt < Date.now()) {
    await chrome.storage.local.remove(PENDING_KEY);
    return null;
  }
  return p;
}

export async function cancelEmailSignIn(): Promise<void> {
  await chrome.storage.local.remove(PENDING_KEY);
}

/** Returns the user once the emailed link is clicked, or null while still waiting. */
export async function pollEmailSignIn(requestId: string): Promise<User | null> {
  const result = await api.pollEmailSignIn(requestId);
  if (result.status === "pending") return null;
  await chrome.storage.local.remove(PENDING_KEY);
  await setToken(result.token);
  return result.user;
}

export async function signOut(): Promise<void> {
  await setToken(null);
  try {
    await chrome.identity.clearAllCachedAuthTokens();
  } catch {
    // Not signed in with Google; nothing to clear.
  }
}
