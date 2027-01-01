# FitLetter

Chrome side-panel extension that scores how well your resume fits a job post and drafts a cover letter using only facts from that resume.

![Match screen: a fit score of 74, with each met requirement backed by a quote from the resume](docs/screenshots/match.png)

![Cover letter screen: a drafted letter with the claims taken from the resume highlighted](docs/screenshots/letter.png)

![Application tracker: jobs that need a follow-up and upcoming interviews](docs/screenshots/tracker.png)

The screenshots show the real interface with sample data. FitLetter isn't on the Chrome Web Store yet.

## Code layout

Requirements: the FitLetter Software Requirements Document (FR/BR/NFR/SEC IDs are referenced in code comments).

```
backend/     Next.js 16 API (auth, resumes, AI calls). Holds every secret.
extension/   Chrome MV3 extension: Vite + CRXJS + React + Tailwind v4.
```

## Status

- Milestone 1: Google and email magic-link sign-in, PDF resume upload parsed by Claude, resume review and edit, settings, account deletion.
- Milestone 2: OnlineJobs.ph job reading, paste fallback, fit score with evidence, cover letters, monthly free limits.
- Milestone 3: application tracker, free-use counts in the header, upgrade screen.
- Milestone 4: PayMongo billing. Job Hunt Pass through PayMongo's hosted checkout; Pro monthly and yearly as PayMongo subscriptions paid on `/billing/pay/<token>`; verified webhooks; daily billing job for Pass expiry, grace periods and reminder emails.
- Milestone 5: JobStreet (ph.jobstreet.com) and LinkedIn job reading, including jobs opened beside search results; Pro resume versions (up to 5, a default, and a per-job picker); Pro resume tweaks (2 or 3 honest changes per job, checked against the resume); accessibility pass. The LinkedIn reader is verified against public job pages and synthetic markup only: test it while signed in before launch.
- Milestone 6: launch readiness. Letters stream in as they are written; Download my data (`/api/account/export`) and Send feedback in Settings; home page, `/privacy` and `/terms` served by the backend; rate limits (SEC-6); per-user AI cost metering with a daily alert email (NFR-4); launch metrics at `/api/admin/metrics`; placeholder icons; store screenshots in `store/` (composed by `extension/dev/store.html?state=…&title=…&sub=…` and `?tile` for the promo tile, shot at 1280×800 with deviceScaleFactor 1 while the preview server runs); `npm run package -w extension` builds the store zip.
- Calendar and reminders: interview and other dates on each tracked job, a month calendar in the tracker, follow-up reminders two weeks after applying (Chrome notifications and a toolbar badge, hourly, can be turned off in Settings), and a warning before applying again to a similar job (same post, same company and role, or a near-identical description; plain text matching in `backend/src/lib/tracker.ts`, no AI call).
- "Did you apply?": 10 minutes after a letter is copied, Home asks whether it was sent (yes marks it Applied and starts the follow-up reminder; not yet asks again tomorrow), and the letter screen offers Mark as applied right after copying.
- Scam warnings: rules in `extension/src/lib/scam.ts` flag upfront fees, moving to chat apps, requests for PINs or bank logins, money passing through the applicant's account, task and investment schemes, big pay for no experience, and IDs before an interview. They run in the panel (nothing is sent anywhere), quote what they found, ignore negated phrases such as "no placement fee", and never block the user.
- Getting noticed: the job reader also lists what the post tells applicants to do (a code word or first line, a subject line, attachments, a video, questions to answer), keeping only instructions whose words appear in the post (`checkApplySteps` in `backend/src/lib/job-ai.ts`). Letters carry the code word or first line, and the review flags a letter without it. The match screen shows the checklist and drafts answers to the post's questions (or any question the user adds) from resume facts, with [blanks] for what only the user knows; the letter screen repeats the checklist under "Before you send it". On a tracked job: a follow-up message (once applied) and a thank-you note (once interviewing), written from the letter that was sent; Pro adds interview prep (likely questions with answers, honest answers for gaps, questions to ask). Prompts in `backend/src/lib/apply-ai.ts`. Posts read before this get their instructions on their next open.
- Dark mode: Settings → Appearance (Light, Dark, Auto). Auto follows the computer's setting; the choice is kept in the panel's localStorage and applied before the first paint (`extension/src/lib/theme.ts`).

## Setup

1. `npm install` at the repo root (npm workspaces).
2. **Google OAuth client.** In Google Cloud Console create an OAuth client of type *Chrome Extension*. Its Application ID must be your extension ID (step 4).
3. **Backend env.** Copy `backend/.env.example` to `backend/.env.local` and fill it in: MongoDB Atlas URI, a `SESSION_SECRET` of 32+ characters, `ANTHROPIC_API_KEY`, `GOOGLE_CLIENT_ID`, and `EXTENSION_ORIGINS=chrome-extension://<your extension id>`. Leave `RESEND_API_KEY` empty in development: magic links print to the server log.
4. **Extension env.** Copy `extension/.env.example` to `extension/.env.local`: `VITE_API_URL=http://localhost:3000` and `VITE_GOOGLE_CLIENT_ID`. To keep the extension ID stable, pack the extension once (chrome://extensions → Pack extension), take the public key from the packed manifest, and set it as `EXTENSION_KEY`.
5. Run `npm run dev:backend` and `npm run dev:extension`, then load `extension/dist` in chrome://extensions with Developer mode on (Load unpacked). Click the FitLetter icon: on the three job sites it opens over the page (so does the floating logo on a job post), elsewhere in the side panel, where it also reads the job on that page if it can.

### Payments (PayMongo)

1. In the PayMongo dashboard, ask support to enable **Subscriptions** and **card vaulting** on your account (both are required for Pro, per PayMongo's docs).
2. Put `PAYMONGO_SECRET_KEY` and `PAYMONGO_PUBLIC_KEY` (test keys first) in `backend/.env.local`, and set `APP_URL` to the public **https** URL of the backend (PayMongo rejects http and IP addresses; use a tunnel such as `cloudflared` or a Vercel preview for local testing).
3. Run `npm run paymongo:setup -w backend`. It creates the two Pro plans and the webhook, and prints `PAYMONGO_PLAN_PRO_MONTHLY`, `PAYMONGO_PLAN_PRO_YEARLY` and `PAYMONGO_WEBHOOK_SECRET` to add to the env.
4. Set `CRON_SECRET`. On Vercel, `backend/vercel.json` runs `/api/cron/billing` daily at 09:00 Manila; elsewhere, call it daily with `Authorization: Bearer $CRON_SECRET`.
5. Before launch, send a test event from the PayMongo dashboard and confirm the webhook returns 200 (the signature format is checked both ways in `backend/src/lib/paymongo.ts`), and test subscription cancel in test mode (PayMongo's guide and API reference disagree on the cancel call).

### Launch checklist

1. Fill in the milestone 6 env (see `backend/.env.example`): `LEGAL_NAME` and `CONTACT_EMAIL` (required for `/privacy` and `/terms` to render), and optionally `LEGAL_ADDRESS`, `PRIVACY_EMAIL`, and `ADMIN_EMAIL` with `USD_PHP_RATE` for the AI cost alert.
2. Replace the placeholder icons in `extension/public/icons` with the brand mark (same names and sizes).
3. Test the LinkedIn reader while signed in, and finish the PayMongo checks above.
4. Put `VITE_API_URL` (the https backend) and `VITE_GOOGLE_CLIENT_ID` in `extension/.env.production.local`, then run `npm run package -w extension`. It refuses to build if the bundle still points at localhost, drops the dev-only manifest `key`, and writes `release/fitletter-<version>.zip`.
5. Upload the zip with the listing in `CHROMEWEBSTORE.md`. Check launch metrics with `curl -H "Authorization: Bearer $CRON_SECRET" <backend>/api/admin/metrics`.

After publishing to the Chrome Web Store, add the store-assigned extension ID to the OAuth client and to `EXTENSION_ORIGINS`, and set `CHROME_STORE_URL` so the home page links to the listing.

## Previewing the UI without a backend

`npm run preview -w extension`, then open http://localhost:5199/dev/preview.html?state=home (states are listed at the top of `extension/dev/mocks.ts`). Chrome APIs and the backend are faked by `extension/dev/mocks.ts`.

## Checks

`npm run typecheck` · `npm run lint -w backend` · `npm run build`
