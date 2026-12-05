/**
 * Light, dark, or whatever Chrome and the computer use. The choice lives in the
 * panel's localStorage so it can be read synchronously before the first paint:
 * no white flash when someone using dark mode opens the panel.
 */
export type ThemePref = "system" | "light" | "dark";

const KEY = "fitletter-theme";
const media = () => window.matchMedia?.("(prefers-color-scheme: dark)");

export function getTheme(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function apply(pref: ThemePref) {
  const dark = pref === "dark" || (pref === "system" && !!media()?.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

export function setTheme(pref: ThemePref) {
  try {
    if (pref === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch {
    /* storage blocked: the choice lasts until the panel closes */
  }
  apply(pref);
}

/** Call once before the app renders. Follows the system setting live while the choice is "system". */
export function initTheme() {
  apply(getTheme());
  media()?.addEventListener("change", () => {
    if (getTheme() === "system") apply("system");
  });
}
