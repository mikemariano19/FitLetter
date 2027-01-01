import { LOGO_KEY, LOGO_TOP_KEY, type FloatingMessage, type FloatingState } from "../lib/floating";
import { jobPageKey } from "../lib/job-pages";

/**
 * The FitLetter logo on job pages, and the panel it opens over the page. The
 * panel is the extension's own page in a frame, so the site can't read it. It
 * loads only once opened. The logo shows on job pages; an open panel stays
 * through an apply page too. Nothing on the page is read here.
 */
const HOST_ID = "fitletter-floating";

const CSS = `
  :host { all: initial; }
  * { box-sizing: border-box; font-family: ui-sans-serif, system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }
  [hidden] { display: none !important; }
  .logo { position: fixed; right: 0; display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 1px solid #dccdf0; border-right: 0; border-radius: 14px 0 0 14px; background: #fff; box-shadow: 0 4px 16px rgb(31 24 48 / 0.2); cursor: pointer; touch-action: none; }
  .logo:hover { background: #f7f3fc; }
  .logo svg { width: 28px; height: 28px; pointer-events: none; }
  .panel { position: fixed; top: 12px; right: 12px; bottom: 12px; display: flex; flex-direction: column; width: min(380px, calc(100vw - 24px)); overflow: hidden; border: 1px solid #c2a9e2; border-radius: 16px; background: #fbfafd; box-shadow: 0 12px 40px rgb(31 24 48 / 0.28); animation: in 220ms cubic-bezier(0.16, 1, 0.3, 1); }
  @keyframes in { from { opacity: 0; transform: translateX(24px); } }
  .bar { display: flex; flex: none; justify-content: space-between; height: 34px; background: #6a47a6; }
  .bar button { height: 34px; padding: 0 14px; border: 0; background: none; color: #fff; font-size: 12px; font-weight: 600; cursor: pointer; }
  .bar button:hover { background: rgb(255 255 255 / 0.15); }
  iframe { flex: 1; min-height: 0; width: 100%; border: 0; color-scheme: normal; }
  :focus-visible { outline: 2px solid #6a47a6; outline-offset: 2px; }
  .bar :focus-visible { outline-color: #fff; outline-offset: -4px; }
  @media (prefers-reduced-motion: reduce) { .panel { animation: none; } }
  @media print { :host { display: none; } }
`;
const LOGO = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="7" fill="#6a47a6"/><path d="M8 17.5v-11h8M8 12h6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const send = <T>(message: FloatingMessage) => chrome.runtime.sendMessage(message) as Promise<T>;

function button(className: string, text: string) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = className;
  b.textContent = text;
  return b;
}

async function start() {
  const state = await send<FloatingState | undefined>({ type: "FITLETTER_FLOATING_STATE" });
  if (!state) return;
  const saved = await chrome.storage.local.get([LOGO_KEY, LOGO_TOP_KEY]);
  let enabled = saved[LOGO_KEY] !== false;
  let top = typeof saved[LOGO_TOP_KEY] === "number" ? saved[LOGO_TOP_KEY] : 0.46;
  let open = state.open;

  // One left by an older copy of the extension, before an update.
  document.getElementById(HOST_ID)?.remove();
  const host = document.createElement("div");
  host.id = HOST_ID;
  // Inline, so no style on the page can move or cover it.
  host.style.cssText = "all: initial !important; position: fixed !important; z-index: 2147483647 !important;";
  const root = host.attachShadow({ mode: "closed" });
  // A constructed sheet: the site's content security policy can't block it.
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(CSS);
  root.adoptedStyleSheets = [sheet];

  const logo = button("logo", "");
  logo.innerHTML = LOGO;
  logo.setAttribute("aria-label", "Open FitLetter");
  logo.title = "Open FitLetter. Drag to move.";

  const panel = document.createElement("section");
  panel.className = "panel";
  panel.setAttribute("aria-label", "FitLetter");
  const bar = document.createElement("div");
  bar.className = "bar";
  const side = button("", "Keep open at the side");
  const hide = button("", "Hide");
  bar.append(side, hide);
  panel.append(bar);
  let frame: HTMLIFrameElement | null = null;

  root.append(logo, panel);
  document.documentElement.append(host);

  function place() {
    logo.style.top = `${Math.max(8, Math.min(innerHeight - 56, top * innerHeight))}px`;
  }
  function render() {
    if (open && !frame) {
      frame = document.createElement("iframe");
      frame.title = "FitLetter";
      frame.allow = "clipboard-write";
      frame.src = chrome.runtime.getURL(`src/sidepanel/index.html?floating=${state!.tabId}`);
      panel.append(frame);
    }
    panel.hidden = !open;
    logo.hidden = open || !enabled || !jobPageKey(location.href);
    place();
  }
  function show(next: boolean, tell = true) {
    if (open === next) return;
    open = next;
    render();
    (open ? hide : logo).focus({ preventScroll: true });
    if (tell) void send({ type: "FITLETTER_FLOATING_SET", open }).catch(() => undefined);
  }

  /** The next open starts from what was saved, not from an old copy. Letter edits are saved as they're typed. */
  function unload() {
    frame?.remove();
    frame = null;
  }

  hide.addEventListener("click", () => show(false));
  side.addEventListener("click", () => {
    // Chrome opens the side panel only straight from a click: send first, then close.
    void send<{ ok: boolean }>({ type: "FITLETTER_FLOATING_TO_SIDE" }).then(
      (r) => {
        if (!r?.ok) return;
        show(false, false);
        unload();
      },
      () => undefined,
    );
  });

  // Drag up or down; a press that hardly moves is a click.
  let drag: { y: number; top: number } | null = null;
  let moved = false;
  logo.addEventListener("pointerdown", (e) => {
    drag = { y: e.clientY, top: logo.offsetTop };
    moved = false;
    logo.setPointerCapture(e.pointerId);
  });
  logo.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    if (Math.abs(dy) > 4) moved = true;
    if (!moved) return;
    top = Math.max(0, Math.min(1, (drag.top + dy) / innerHeight));
    place();
  });
  const drop = () => {
    drag = null;
    if (moved) void chrome.storage.local.set({ [LOGO_TOP_KEY]: top });
  };
  logo.addEventListener("pointerup", drop);
  logo.addEventListener("pointercancel", drop);
  logo.addEventListener("click", () => {
    if (!moved) show(true);
    moved = false;
  });

  chrome.runtime.onMessage.addListener((message: { type?: string; moved?: boolean }, _sender, sendResponse) => {
    if (message?.type === "FITLETTER_FLOATING_TOGGLE") {
      show(!open);
      sendResponse({ ok: true });
    }
    if (message?.type === "FITLETTER_FLOATING_HIDE") {
      show(false);
      if (message.moved) unload();
    }
    return false;
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes[LOGO_KEY]) enabled = changes[LOGO_KEY].newValue !== false;
    if (changes[LOGO_TOP_KEY] && !drag) top = Number(changes[LOGO_TOP_KEY].newValue) || top;
    render();
  });
  addEventListener("resize", place);

  // LinkedIn and JobStreet open jobs without reloading, and no event reaches a content script for it.
  let url = location.href;
  let lastJob = jobPageKey(url);
  const watch = setInterval(() => {
    // The extension was updated or removed: this copy can't work any more.
    if (!chrome.runtime?.id) {
      clearInterval(watch);
      host.remove();
      return;
    }
    if (location.href === url) return;
    url = location.href;
    const job = jobPageKey(url);
    if (!open && job && job !== lastJob) unload(); // don't reopen on the last job
    lastJob = job ?? lastJob;
    render();
  }, 800);

  render();
}

void start().catch(() => undefined);
