import { useCallback, useEffect, useState } from "react";

/**
 * The user's own changes to a letter, saved on this computer as they type, so
 * leaving the screen or closing the panel never loses them. Nothing is sent:
 * the server gets the text only when the user copies or humanizes the letter.
 *
 * One storage key per letter, so each keystroke writes one letter and two
 * writes can't overwrite each other.
 */
const PREFIX = "letterEdit:";
/** Edits this old are for jobs long gone. */
const KEEP_MS = 90 * 86_400_000;

type Saved = { text: string; at: number };

async function load(): Promise<Record<string, string>> {
  const all = await chrome.storage.local.get(null);
  const edits: Record<string, string> = {};
  const old: string[] = [];
  for (const [key, value] of Object.entries(all)) {
    if (!key.startsWith(PREFIX)) continue;
    const saved = value as Partial<Saved> | undefined;
    if (typeof saved?.text !== "string" || typeof saved.at !== "number" || Date.now() - saved.at > KEEP_MS) old.push(key);
    else edits[key.slice(PREFIX.length)] = saved.text;
  }
  if (old.length) await chrome.storage.local.remove(old);
  return edits;
}

/** Sign-out and account deletion: letters are personal, so none stay behind. */
async function clearStored(): Promise<void> {
  const all = await chrome.storage.local.get(null);
  await chrome.storage.local.remove(Object.keys(all).filter((k) => k.startsWith(PREFIX)));
}

export type LetterEdits = {
  /** Edited text by letter id. Letters with no edits aren't in it. */
  edits: Record<string, string>;
  /** The last save failed: the edits last only while the panel is open. */
  failed: boolean;
  /** Saves the edited text, or forgets it when null. */
  setEdit: (draftId: string, text: string | null) => void;
  clear: () => Promise<void>;
  /** Reads what another open panel saved. */
  reload: () => Promise<void>;
};

export function useLetterEdits(): LetterEdits {
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // Anything typed before the load finishes is newer: it wins.
    load()
      .then((saved) => setEdits((now) => ({ ...saved, ...now })))
      .catch(() => undefined);
  }, []);

  const setEdit = useCallback((draftId: string, text: string | null) => {
    setEdits(({ [draftId]: _, ...rest }) => (text === null ? rest : { ...rest, [draftId]: text }));
    const key = PREFIX + draftId;
    const write = text === null ? chrome.storage.local.remove(key) : chrome.storage.local.set({ [key]: { text, at: Date.now() } satisfies Saved });
    write.then(
      () => setFailed(false),
      () => setFailed(true),
    );
  }, []);

  const clear = useCallback(async () => {
    setEdits({});
    await clearStored().catch(() => undefined);
  }, []);

  const reload = useCallback(async () => {
    try {
      setEdits(await load());
    } catch {
      /* keep what's on screen */
    }
  }, []);

  return { edits, failed, setEdit, clear, reload };
}
