import { collections } from "@/lib/db";
import { sha256 } from "@/lib/magic-link";

function page(title: string, body: string, status = 200) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · LetterFit</title>
<style>body{font:16px/1.5 system-ui,sans-serif;background:#f7f4fb;color:#2a2238;display:grid;place-items:center;min-height:100vh;margin:0}main{max-width:26rem;padding:2rem;text-align:center}h1{font-size:1.4rem;margin:0 0 .5rem}</style>
</head><body><main><h1>${title}</h1><p>${body}</p></main></body></html>`;
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}

/** FR-1 magic link, step 2: the link in the email lands here. */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (!token) return page("Link not valid", "This sign-in link is incomplete. Request a new one from the extension.", 400);

  const { loginRequests } = await collections();
  const result = await loginRequests.findOneAndUpdate(
    { tokenHash: sha256(token), verifiedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { verifiedAt: new Date() } },
  );
  if (!result) {
    return page("Link expired", "This sign-in link has expired or was already used. Request a new one from the extension.", 410);
  }
  return page("You're signed in", "Go back to the LetterFit side panel in Chrome. You can close this tab.");
}
