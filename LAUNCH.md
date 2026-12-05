# Launch checklist

The order matters: the Google sign-in client, the extension ID and the backend's allowed origins depend on each other.

Secrets live only in `backend/.env.local`, `extension/.env.local` and `extension/.env.production.local` (all git-ignored), and later in Vercel's environment variables. Never commit them or paste the database password into a chat.

## Status

| Step | What | Status |
|---|---|---|
| 1 | MongoDB Atlas database | ✅ Done 2026-12-06. Database `fitletter`; `npm run db:check -w backend` passes. |
| 2 | Extension ID and Google sign-in client | ⏳ Next. Draft zip is built. |
| 3 | Deploy the backend to Vercel | Not started |
| 4 | Test the live backend end to end | Not started |
| 5 | Package and submit the extension | Not started |
| 6 | After approval | Not started |

## 1. MongoDB Atlas ✅

- Free M0 cluster on AWS Singapore (ap-southeast-1).
- Network Access allows `0.0.0.0/0`. Vercel has no fixed IP addresses; the password protects the database.
- `MONGODB_URI` and `MONGODB_DB=fitletter` are in `backend/.env.local`.
- Check any time: `npm run db:check -w backend`. The backend creates the collections and indexes on first start.
- Clean-up: delete the first, unused database user in Atlas (Security → Database Access). Only the one in `MONGODB_URI` is needed.

## 2. Extension ID and Google sign-in client ⏳

The placeholder zip `extension/release/fitletter-draft-for-id.zip` exists only to get the ID. Its backend address and client ID are fake: never submit it for review. Rebuild it with `VITE_API_URL=https://placeholder.invalid VITE_GOOGLE_CLIENT_ID=placeholder npx vite build --outDir <dir>` and zip with `tar -a -c -f out.zip *` (PowerShell's Compress-Archive writes backslash paths the store can reject).

1. **Developer account:** chrome.google.com/webstore/devconsole, the Google account you'll publish under, one-time US$5 fee, publisher name and contact email.
2. **Draft:** New item → upload `fitletter-draft-for-id.zip`. Don't fill in the listing or submit.
3. **Copy from the draft:** the item ID (32 lowercase letters) and, on the Package tab, **View public key** (the text between the BEGIN and END lines).
4. **Google Cloud Console** (console.cloud.google.com): project **FitLetter**. OAuth consent screen: app name FitLetter, support email, user type External. Credentials → OAuth client ID → type **Chrome Extension** → paste the item ID. Copy the client ID (ends in `.apps.googleusercontent.com`).
5. **Save:**
   - `extension/.env.local` (copy from `.env.example`): `VITE_GOOGLE_CLIENT_ID=<client ID>` and `EXTENSION_KEY=<public key>`.
   - `backend/.env.local`: `GOOGLE_CLIENT_ID=<same client ID>` and `EXTENSION_ORIGINS=chrome-extension://<item ID>`.
6. **Verify:** build with the key, load it unpacked, and check the ID in chrome://extensions matches the store's item ID.

## 3. Deploy the backend to Vercel

- Import the GitHub repo, root directory `backend`.
- Function region Singapore (`sin1`), next to the database.
- Environment variables: everything in `backend/.env.example`. Easy to miss:
  - `APP_URL` = the Vercel URL.
  - `SESSION_SECRET` and `CRON_SECRET` = long random strings.
  - `LEGAL_NAME` and `CONTACT_EMAIL`: `/privacy` and `/terms` won't render in production without them, and the store needs the privacy policy link.
  - `RESEND_API_KEY` and `EMAIL_FROM` so magic-link emails send.
  - `ANTHROPIC_API_KEY`.
  - PayMongo test keys first, then `npm run paymongo:setup -w backend` against the live URL for the plans and the webhook.
- Plan: Vercel Hobby is for non-commercial use. FitLetter takes payments, so switch to Pro before charging real money. Hobby is fine for testing.

## 4. Test the live backend

Open `/`, `/privacy` and `/terms`. Load an unpacked build pointed at the Vercel URL and go through: sign in, upload a resume, check a job, write a letter, the tracker, and a PayMongo test-card payment.

## 5. Package and submit

- `extension/.env.production.local`: `VITE_API_URL=<Vercel https URL>` and `VITE_GOOGLE_CLIENT_ID`.
- `npm run package -w extension` → `extension/release/fitletter-<version>.zip` (it removes the dev `key` and refuses localhost).
- Upload it to the same draft, fill in the listing from `CHROMEWEBSTORE.md` (description, permission reasons, privacy) with the images in `store/`, and submit. Review usually takes a few days.

## 6. After approval

- Set `CHROME_STORE_URL` on Vercel so the home page links to the listing.
- Switch PayMongo to live keys.
