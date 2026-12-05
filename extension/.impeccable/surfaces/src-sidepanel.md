---
version: 1
slug: "src-sidepanel"
primary_target: "src/sidepanel"
related_targets: []
---

# Surface: FitLetter side panel (extension/src/sidepanel)

Mode: Operate. Chrome side panel, 320–500 px wide, light mode.
Audience/job: Filipino job seekers signing in, uploading a PDF resume, checking and correcting what was parsed, then (milestone 2+) matching jobs and drafting letters.
Constraints: NFR-5 (4.5:1 contrast, keyboard reachable, 44 px targets), NFR-2 (opens < 1 s), warm plain-English voice.
Milestone 1 screens: sign-in (Google + email link, waiting state), first-run upload, parsing, review/edit, home, settings (plan, sign out, delete account).

## Direction contract
THESIS: The category standard, played straight: a calm assistant panel where your resume is the source of truth. Refuses nothing about the expected arrangement; refuses generic grey with a random violet.
OWN-WORLD: Pastel Ube on white. Ube-tinted neutrals (lavender-grey borders and secondary text), one deep ube for primary actions and focus, pale ube wash for selected and info surfaces. White cards, 12 px radius, hairline borders, no heavy shadows. System UI stack. Status: green saved, amber needs review, red errors only.
STORY: The visitor sees who they are signed in as and their plan, sees their resume as clear sections they can trust, corrects anything wrong inline, saves, and knows the next step is opening a job post.
FIRST VIEWPORT: Sticky top bar (wordmark left, plan pill + settings right). Below, the screen title and one-line helper. Then section cards (Skills, Experience, Projects, Education) with counts. Primary action pinned in a bottom bar, full width.
FORM: Canon (the standing exit), chosen by the user over the roll. seed:2de74ce942f248cf
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
