# Chrome Web Store Listing — FitLetter

> Last Updated: 2026-12-05 · Status: milestone 6 of 6 built; ready to submit once the launch checklist in README.md is done

## Store Listing

**Extension Name**
FitLetter

**Short Description** (≤132 chars)
See how well your resume fits a job post and draft an honest cover letter using only facts from your own resume.

**Detailed Description**
FitLetter sits next to the job post you're reading: click its logo on the page, or open it in Chrome's side panel. Upload your resume once, then open any job on OnlineJobs.ph, JobStreet or LinkedIn and FitLetter will:

• Score how well your resume fits the job, and show the proof: each requirement you meet is matched to a line from your resume.
• Show what's missing, so you know what to address before you apply.
• Write a cover letter for that job using only facts from your resume. It never invents experience, titles or numbers.
• Keep track of the jobs you've applied to, with status and notes, interview dates on a calendar, and a reminder to follow up when an employer hasn't replied.
• Warn you before you apply to the same company and role twice, so your application doesn't look like spam.
• Point out signs of a job scam in a post, like fees to get hired or "message HR on Telegram".

On other job sites, open the job and click the FitLetter icon. It reads the post if it can, or you can paste the description.

Free: 10 job checks and 5 cover letters a month.
Pro (₱199 a month or ₱1,590 a year): no monthly limits, up to 5 resume versions, and suggested resume tweaks for each job.
Job Hunt Pass (₱249 for 30 days): Pro for one month, no renewal.

Your resume and letters are yours. FitLetter never sells your data or uses it to train AI models, and you can download or delete everything from Settings.

**Category**
Productivity

**Single Purpose**
Helps job seekers tailor a cover letter to the job post they are viewing, using only facts from their own resume.

**Primary Language**
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon | 128×128 PNG | 🟨 Placeholder mark; replace with the brand icon (same names and sizes) | extension/public/icons/icon-128.png |
| Screenshot 1: fit score with proof | 1280×800 | ✅ | store/1-match.png |
| Screenshot 2: cover letter | 1280×800 | ✅ | store/2-letter.png |
| Screenshot 3: scam warning signs | 1280×800 | ✅ | store/3-scam.png |
| Screenshot 4: tracker and follow-up reminders | 1280×800 | ✅ | store/4-tracker.png |
| Screenshot 5: interview calendar | 1280×800 | ✅ | store/5-calendar.png |
| Small Promo Tile | 440×280 | ✅ | store/promo-440x280.png |

Screenshots come from the UI preview with `&store` added to the URL (for example `?state=match&store`), which swaps real employers and marketplaces for fictional names so no company appears to endorse FitLetter.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| sidePanel | permissions | Shows FitLetter next to the job post the user is reading, so they can compare the post with their fit score and draft. Clicking the toolbar icon opens the side panel. On the three supported job sites it opens the same interface in a floating panel, which has a button to keep it open in the side panel. |
| storage | permissions | Keeps the user signed in and remembers a pending email sign-in and the user's own letter edits while the panel is closed. Also remembers the match or letter open in each tab, so the floating panel can reopen it after a page change (cleared when Chrome closes), and whether and where to show the logo on job pages. Stored only on the user's device. |
| alarms | permissions | Checks the user's application tracker about once an hour so it can remind them to follow up on a job they applied to two weeks ago, or about an interview they added for the next day. Nothing runs when the user is signed out or has turned reminders off. |
| notifications | permissions | Shows those reminders as Chrome notifications: "Time to follow up?" for a job with no reply, and "Interview tomorrow at 9:00 PM" for a date the user added. At most one notification per reminder; the user can turn them off in Settings. |
| activeTab | permissions | Lets the user use FitLetter on job sites other than the three below. When they click the toolbar icon, FitLetter reads that one tab to find the job post on it. Without a click it has no access to other sites. |
| scripting | permissions | Used with activeTab, only after that click, to run one bundled function that reads the page's job data and text. It never changes the page and never runs remote code. |
| identity | permissions | Lets the user sign in with the Google account already in Chrome, so their saved resume follows them. |
| https://www.onlinejobs.ph/* | host_permissions | Reads the title, description and job details of the OnlineJobs.ph job post open in the current tab, so FitLetter can check the user's fit and write a cover letter for that job. It reads only after the user opens the panel and only on job post pages. It never changes the site's own content or submits anything. |
| https://ph.jobstreet.com/* | host_permissions | Reads the title, company, location, salary and description of the JobStreet job the user has open (a job page, or a job opened beside the search results), so FitLetter can check their fit and write a cover letter for it. Reads only when the user opens the panel. Never changes the site's own content or submits anything. |
| https://www.linkedin.com/* | host_permissions | Reads the title, company, location and description of the LinkedIn job the user has open (a job page, or a job opened beside the job search list), for the same purpose. Reads only when the user opens the panel, only from pages the user can already see while signed in. Never changes the site's own content, submits anything or reads messages, profiles or the feed. |
| Content scripts on onlinejobs.ph/jobseekers/*, ph.jobstreet.com/*, linkedin.com/* | content_scripts | One script reads the job post on the current page and passes it to the panel, only when the open panel asks. The other shows a small FitLetter logo on job post pages, which opens the floating panel when clicked; it checks only the page's address, not its content, and the user can turn the logo off in Settings. JobStreet and LinkedIn open jobs without loading a new page, so the scripts run site-wide and act only on job posts. On OnlineJobs.ph they also cover the apply page, so an open panel stays open while the user applies. |
| src/sidepanel/index.html on the same three sites | web_accessible_resources | Lets the floating panel show FitLetter's own page in a frame on job pages. The site can't read what's inside it. |

## Privacy & Data Use

**Does the extension collect user data?** Yes

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | Yes (name, email, phone and location from the resume) | Yes, to FitLetter's server | Account and writing the user's own cover letters | Processed by our AI provider only to read the resume and draft letters; never sold |
| User content | Yes (tracker notes and the letters the user copies) | Yes, to FitLetter's server | Showing the user their own application tracker | No |
| Financial and payment info | No. Payments happen on PayMongo's pages; card and wallet details go straight from the browser to PayMongo | — | — | PayMongo processes payments |
| Authentication info | Yes (sign-in token) | Yes | Keeping the user signed in | No |
| Website content | Yes (the OnlineJobs.ph, JobStreet or LinkedIn job post the user checks, a job post on another site where they clicked the FitLetter icon, or job text they paste) | Yes, to FitLetter's server, when the user taps Check my fit. The post's title, company and description are also checked against the user's own tracker when the panel finds a job, to warn before applying twice | Scoring fit and drafting the letter | Processed by our AI provider only; never sold |
| Health, financial, location history, web history, communications | No | — | — | — |

- Data is not sold to third parties, and never used to train AI models (SRD SEC-8).
- Data is not used or transferred for purposes unrelated to the single purpose.
- Data is not used to determine creditworthiness or for lending.
- Privacy policy URL: `<backend URL>/privacy` (terms at `/terms`). The pages refuse to render in production until `LEGAL_NAME` and `CONTACT_EMAIL` are set.
- Users can download everything FitLetter holds about them (Settings → Download my data) and delete their account.

## Version History

| Version | Date | Notes |
|---------|------|-------|
| 0.1.0 | 2026-12-05 | Milestone 1 (unreleased): sign-in, resume upload and review, settings. |
| 0.1.0 | 2026-12-05 | Milestone 2 (unreleased): reads OnlineJobs.ph job posts, paste-a-job fallback, fit score with evidence, cover letter drafts. Adds the onlinejobs.ph host permission and content script. Store screenshots should now show the match and letter screens. |
| 0.1.0 | 2026-12-05 | Milestone 3 (unreleased): application tracker (copying a letter saves the job; status, notes, filters), free-use counts in the header, upgrade screen with plan comparison. No new permissions. |
| 0.1.0 | 2026-12-05 | Milestone 5 (unreleased): reads JobStreet and LinkedIn job posts; Pro keeps up to 5 resume versions and picks one per job; Pro resume tweaks for each job; accessibility pass (keyboard focus moves to each new screen, labelled controls, 44px targets). **New permissions:** ph.jobstreet.com and www.linkedin.com host permissions and content script matches, justified above. Users updating from an earlier build will see Chrome ask to approve them. |
| 0.1.0 | 2026-12-05 | Milestone 4 (unreleased): Pro and Job Hunt Pass upgrades open PayMongo in a new tab; Settings shows renewal or end date, cancel and pay-now. No new permissions. |
| 0.9.0 | 2026-12-05 | Milestone 6 (launch candidate): cover letters stream in as they are written; Settings adds Download my data, Send feedback, and privacy and terms links; extension icons and homepage link. Backend adds the home page, privacy policy and terms, rate limits, per-user AI cost tracking with a daily alert, and launch metrics. No new permissions. |
| 0.9.0 | 2026-12-05 | Calendar and reminders (unreleased): interview dates and a calendar in the tracker, follow-up reminders, and a warning before applying to a similar job twice. **New permissions:** alarms and notifications, justified above. No users yet, so nobody is asked to re-approve. |
| 0.9.0 | 2026-12-05 | (unreleased) "Did you apply?" prompt after copying a letter; scam warning signs on job posts, checked in the panel. No new permissions. |
