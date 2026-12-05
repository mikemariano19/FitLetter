/** Small server-rendered pages opened in a normal browser tab (magic link, billing). Pastel Ube tokens from DESIGN.md. */

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const STYLE = `
:root{--ube-50:#f7f3fc;--ube-100:#eee6f8;--ube-200:#dccdf0;--ube-300:#c2a9e2;--ube-600:#6a47a6;--ube-700:#573a8c;--ube-800:#452e70;
--ink:#1f1830;--muted:#5d546e;--subtle:#6b6280;--line:#e7e1ef;--canvas:#fbfafd;--bad:#b42318;--bad-bg:#fdecea;--ok:#1e7a4f;--ok-bg:#e6f4ec;--warn:#7a5200;--warn-bg:#fff3d6}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;background:var(--canvas);color:var(--ink);font:15px/1.5 ui-sans-serif,system-ui,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
::selection{background:var(--ube-200)}
main{max-width:28rem;margin:0 auto;padding:40px 20px 56px}
.brand{display:flex;align-items:center;gap:8px;font-weight:700;font-size:17px;letter-spacing:-.01em;margin-bottom:28px}
h1{font-size:22px;line-height:1.25;letter-spacing:-.01em;margin:0 0 6px;text-wrap:balance}
p{margin:0 0 12px;color:var(--muted);text-wrap:pretty}
.card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:16px;margin:20px 0}
.row{display:flex;justify-content:space-between;gap:12px;align-items:baseline}
.price{font-weight:700;font-variant-numeric:tabular-nums}
.small{font-size:13px;color:var(--subtle);margin:0}
label{display:block;font-size:13px;font-weight:500;color:var(--muted);margin:0 0 4px}
input[type=text],input[type=email]{width:100%;min-height:44px;border:1px solid var(--line);border-radius:10px;padding:0 12px;font:inherit;color:var(--ink);background:#fff;caret-color:var(--ube-600)}
input::placeholder{color:var(--subtle)}
input:hover{border-color:var(--ube-300)}
input:focus{outline:none;border-color:var(--ube-600);box-shadow:0 0 0 2px var(--ube-200)}
.field{margin-bottom:12px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.methods{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;background:var(--ube-50);border-radius:12px;margin-bottom:16px}
.methods label{margin:0;min-height:44px;display:grid;place-items:center;border-radius:9px;font-size:14px;font-weight:600;color:var(--muted);cursor:pointer}
.methods input{position:absolute;opacity:0;pointer-events:none}
.methods label:has(input:checked){background:#fff;color:var(--ube-800);box-shadow:0 1px 3px rgba(69,46,112,.12)}
.methods label:has(input:focus-visible){outline:2px solid var(--ube-600);outline-offset:2px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:44px;border:0;border-radius:10px;background:var(--ube-600);color:#fff;font-family:inherit;font-size:15px;font-weight:600;line-height:1;cursor:pointer;text-decoration:none;transition:background-color .15s ease-out,transform .15s ease-out}
.btn:hover{background:var(--ube-700)}
.btn:active{transform:scale(.97)}
.btn:disabled{background:var(--ube-300);cursor:not-allowed;transform:none}
.btn:focus-visible,a:focus-visible{outline:2px solid var(--ube-600);outline-offset:2px}
.alert{border-radius:10px;padding:10px 12px;font-size:14px;margin:0 0 16px;background:var(--bad-bg);color:var(--bad)}
.ok{background:var(--ok-bg);color:var(--ok)}
.info{background:var(--ube-50);color:var(--ube-800)}
[hidden]{display:none!important}
main.wide{max-width:42rem}
.doc h2{font-size:17px;line-height:1.35;margin:32px 0 8px;scroll-margin-top:16px}
.doc h3{font-size:15px;margin:20px 0 6px}
.doc p,.doc li{color:var(--ink);line-height:1.65}
.doc ul{margin:0 0 12px;padding-left:20px}
.doc li{margin:4px 0}
.doc li::marker{color:var(--ube-600)}
.doc table{width:100%;border-collapse:collapse;margin:8px 0 16px;font-size:14px}
.doc th,.doc td{text-align:left;vertical-align:top;padding:8px 10px;border-bottom:1px solid var(--line)}
.doc th{font-weight:600;color:var(--muted);font-size:13px}
.doc .lede{font-size:16px;color:var(--muted)}
.doc .meta{font-size:13px;color:var(--subtle)}
.doc nav ul{list-style:none;padding:0;columns:2;column-gap:20px}
.doc nav a{display:inline-block;padding:3px 0}
.warn-box{background:var(--warn-bg);color:var(--warn);border-radius:10px;padding:10px 12px;font-size:14px;margin:0 0 16px}
footer{max-width:28rem;margin:0 auto;padding:0 20px 40px;font-size:13px;color:var(--subtle);display:flex;gap:16px;flex-wrap:wrap}
footer a{font-weight:500;color:var(--muted);display:inline-block;padding:12px 0}
footer.wide{max-width:42rem}
@media (max-width:420px){.doc nav ul{columns:1}}
a{color:var(--ube-700);font-weight:600;text-underline-offset:4px}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

const MARK = `<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24"><rect width="24" height="24" rx="7" fill="#6a47a6"/><path d="M8 17.5v-11h8M8 12h6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const footer = (wide?: boolean) =>
  `<footer${wide ? ' class="wide"' : ""}><a href="/">FitLetter</a><a href="/privacy">Privacy policy</a><a href="/terms">Terms</a></footer>`;

export function htmlPage(opts: { title: string; body: string; status?: number; head?: string; script?: string; wide?: boolean; footer?: boolean }): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>${esc(opts.title)} · FitLetter</title>${opts.head ?? ""}
<style>${STYLE}</style></head><body><main${opts.wide ? ' class="wide"' : ""}><a class="brand" href="/" style="color:inherit;text-decoration:none">${MARK}FitLetter</a>${opts.body}</main>${opts.footer ? footer(opts.wide) : ""}${
    opts.script ? `<script src="${opts.script}" defer></script>` : ""
  }</body></html>`;
  return new Response(html, {
    status: opts.status ?? 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}
