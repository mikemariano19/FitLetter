# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Job seekers in the Philippines applying online for remote or local roles, mostly on OnlineJobs.ph, LinkedIn and JobStreet. Four confirmed personas (SRD §2): career switchers with little matching history, fresh graduates applying to many entry-level posts, remote job seekers working across several sites, and active hunters (10+ applications a week, the paying users). They use LetterFit in a Chrome side panel open beside the job post they are reading, often in a long session of many applications.

## Product Purpose
LetterFit reads a job post, scores how well the user's resume fits it (0–100, met requirements with sources, honest gaps) and drafts a tailored cover letter using only facts from that resume, in under 30 seconds. It replaces 20–40 minutes of hand-tailoring that most people skip. Success: drafts get copied and used (>60% of generated), users convert to Pro (3–5%).

## Positioning
Never invents experience: every claim in a draft traces back to a cited line in the user's own resume, and gaps are named honestly rather than papered over. Built for Filipino job seekers and local payment methods (GCash, Maya, QR Ph via PayMongo).

## Operating Context
Chrome desktop side panel, 320–500 px wide, beside a job post. Core loop: resume → match → draft → track. The extension never fills or submits job-site forms; the user copies the draft. Free plan has monthly caps; Pro is monthly, yearly, or a one-time 30-day Job Hunt Pass.

## Capabilities and Constraints
- v1: PDF resume upload (≤5 MB) parsed into skills, experience, projects, education, which the user reviews and corrects; match score and gaps; letters in Professional, Friendly or Concise tone; resume tweaks (Pro); application tracker; Free/Pro billing.
- English drafts and English UI in v1; Taglish tone and Filipino UI are later.
- Light mode first; dark mode later.
- Full requirements: `LetterFit — Software Requirements Document` (FR/BR/NFR/SEC IDs).

## Brand Commitments
- Name: LetterFit.
- Theme name: "Pastel Ube" (NFR-6). No existing canvas; to be designed fresh.
- Voice: warm, plain English. Friendly and encouraging, short sentences, no jargon, like a helpful ate/kuya who knows hiring. Honest about gaps, never hype.
- The user has existing logo/brand assets; location not yet provided. Do not fabricate a final logo; any mark used before they arrive is a placeholder.

## Evidence on Hand
No testimonials, user counts, or ratings exist yet. Do not fabricate any.

## Product Principles
1. Honesty over polish: never claim what the resume doesn't support; show sources.
2. Fast beside the post: the panel serves the job post the user is reading, not the other way around.
3. Losing a plan never loses data: resumes, drafts and tracker are always kept.
4. Limits are explained, not thrown: hitting a cap shows an upgrade path, never an error.

## Accessibility & Inclusion
NFR-5: text contrast at least 4.5:1, every action reachable by keyboard, touch targets at least 44 px. Many users are on modest laptops and connections; keep the panel fast (opens in under 1 s, NFR-2).

## Visual Direction Commitment
The user chose the category standard (a clean, familiar AI-assistant side panel) over a distinctive world, on 2026-12-05. Execute convention at full fidelity, no smuggled quirks. Craft bar: Grammarly's side panel (calm, clear, trustworthy). Pastel Ube (NFR-6) remains the palette.
