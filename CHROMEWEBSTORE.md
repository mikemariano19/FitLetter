# Chrome Web Store Listing — LetterFit

> Last Updated: 2026-12-05 · Status: in development (milestone 5 of 6), not ready to submit

## Store Listing

**Extension Name**
LetterFit

**Short Description** (≤132 chars)
See how well your resume fits a job post and draft an honest cover letter using only facts from your own resume.

**Detailed Description**
_Draft. Finish when job matching and cover letters ship (milestone 2+). Lead with function, not feeling._

**Category**
Productivity

**Single Purpose**
Helps job seekers tailor a cover letter to the job post they are viewing, using only facts from their own resume.

**Primary Language**
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon | 128×128 PNG | ⬜ Not created (waiting on brand assets) | |
| Screenshot 1 | 1280×800 | ⬜ Not created | |
| Small Promo Tile | 440×280 | ⬜ Not created | |

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| sidePanel | permissions | LetterFit's whole interface is a side panel that stays open next to the job post the user is reading, so they can compare the post with their fit score and draft. |
| storage | permissions | Keeps the user signed in and remembers a pending email sign-in while the panel is closed. Stored only on the user's device. |
| identity | permissions | Lets the user sign in with the Google account already in Chrome, so their saved resume follows them. |
| https://www.onlinejobs.ph/* | host_permissions | Reads the title, description and job details of the OnlineJobs.ph job post open in the current tab, so LetterFit can check the user's fit and write a cover letter for that job. It reads only after the user opens the panel and only on job post pages. It never changes the page or submits anything. |
| https://ph.jobstreet.com/* | host_permissions | Reads the title, company, location, salary and description of the JobStreet job the user has open (a job page, or a job opened beside the search results), so LetterFit can check their fit and write a cover letter for it. Reads only when the user opens the panel. Never changes the page or submits anything. |
| https://www.linkedin.com/* | host_permissions | Reads the title, company, location and description of the LinkedIn job the user has open (a job page, or a job opened beside the job search list), for the same purpose. Reads only when the user opens the panel, only from pages the user can already see while signed in. Never changes the page, submits anything or reads messages, profiles or the feed. |
| Content script on onlinejobs.ph/jobseekers/job/*, ph.jobstreet.com/*, linkedin.com/* | content_scripts | When the side panel asks, reads the job post on the current page and passes it to the panel. It does nothing on its own. JobStreet and LinkedIn open jobs without loading a new page, so the script runs site-wide and checks for a job only when asked. |

## Privacy & Data Use

**Does the extension collect user data?** Yes

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | Yes (name, email, phone and location from the resume) | Yes, to LetterFit's server | Account and writing the user's own cover letters | Processed by our AI provider only to read the resume and draft letters; never sold |
| User content | Yes (tracker notes and the letters the user copies) | Yes, to LetterFit's server | Showing the user their own application tracker | No |
| Financial and payment info | No. Payments happen on PayMongo's pages; card and wallet details go straight from the browser to PayMongo | — | — | PayMongo processes payments |
| Authentication info | Yes (sign-in token) | Yes | Keeping the user signed in | No |
| Website content | Yes (the OnlineJobs.ph, JobStreet or LinkedIn job post the user checks, or job text they paste) | Yes, to LetterFit's server, only when the user taps Check my fit | Scoring fit and drafting the letter | Processed by our AI provider only; never sold |
| Health, financial, location history, web history, communications | No | — | — | — |

- Data is not sold to third parties, and never used to train AI models (SRD SEC-8).
- Data is not used or transferred for purposes unrelated to the single purpose.
- Data is not used to determine creditworthiness or for lending.
- Privacy policy URL: ⬜ required before submission (SEC-9).

## Version History

| Version | Date | Notes |
|---------|------|-------|
| 0.1.0 | 2026-12-05 | Milestone 1 (unreleased): sign-in, resume upload and review, settings. |
| 0.1.0 | 2026-12-05 | Milestone 2 (unreleased): reads OnlineJobs.ph job posts, paste-a-job fallback, fit score with evidence, cover letter drafts. Adds the onlinejobs.ph host permission and content script. Store screenshots should now show the match and letter screens. |
| 0.1.0 | 2026-12-05 | Milestone 3 (unreleased): application tracker (copying a letter saves the job; status, notes, filters), free-use counts in the header, upgrade screen with plan comparison. No new permissions. |
| 0.1.0 | 2026-12-05 | Milestone 5 (unreleased): reads JobStreet and LinkedIn job posts; Pro keeps up to 5 resume versions and picks one per job; Pro resume tweaks for each job; accessibility pass (keyboard focus moves to each new screen, labelled controls, 44px targets). **New permissions:** ph.jobstreet.com and www.linkedin.com host permissions and content script matches, justified above. Users updating from an earlier build will see Chrome ask to approve them. |
| 0.1.0 | 2026-12-05 | Milestone 4 (unreleased): Pro and Job Hunt Pass upgrades open PayMongo in a new tab; Settings shows renewal or end date, cancel and pay-now. No new permissions. |
