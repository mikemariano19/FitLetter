# LetterFit

Chrome side-panel extension that scores how well your resume fits a job post and drafts a cover letter using only facts from that resume. Requirements: the LetterFit Software Requirements Document (FR/BR/NFR/SEC IDs are referenced in code comments).

```
backend/     Next.js 16 API (auth, resumes, AI calls). Holds every secret.
extension/   Chrome MV3 extension: Vite + CRXJS + React + Tailwind v4.
```

## Status

Milestone 1 (foundation): Google and email magic-link sign-in, PDF resume upload parsed by Claude, review and edit of the parsed resume, settings with sign-out and account deletion. Job-site parsing, matching and letters come in milestone 2.

## Setup

1. `npm install` at the repo root (npm workspaces).
2. **Google OAuth client.** In Google Cloud Console create an OAuth client of type *Chrome Extension*. Its Application ID must be your extension ID (step 4).
3. **Backend env.** Copy `backend/.env.example` to `backend/.env.local` and fill it in: MongoDB Atlas URI, a `SESSION_SECRET` of 32+ characters, `ANTHROPIC_API_KEY`, `GOOGLE_CLIENT_ID`, and `EXTENSION_ORIGINS=chrome-extension://<your extension id>`. Leave `RESEND_API_KEY` empty in development: magic links print to the server log.
4. **Extension env.** Copy `extension/.env.example` to `extension/.env.local`: `VITE_API_URL=http://localhost:3000` and `VITE_GOOGLE_CLIENT_ID`. To keep the extension ID stable, pack the extension once (chrome://extensions → Pack extension), take the public key from the packed manifest, and set it as `EXTENSION_KEY`.
5. Run `npm run dev:backend` and `npm run dev:extension`, then load `extension/dist` in chrome://extensions with Developer mode on (Load unpacked). Click the LetterFit icon to open the side panel.

After publishing to the Chrome Web Store, add the store-assigned extension ID to the OAuth client and to `EXTENSION_ORIGINS`.

## Previewing the UI without a backend

`npm run preview -w extension`, then open http://localhost:5199/dev/preview.html?state=home (states: signin, pending, upload, parsing, review, empty, home, settings). Chrome APIs and the backend are faked by `extension/dev/mocks.ts`.

## Checks

`npm run typecheck` · `npm run lint -w backend` · `npm run build`
