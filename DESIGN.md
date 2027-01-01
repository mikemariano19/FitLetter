---
name: FitLetter
description: A calm Chrome side-panel assistant in Pastel Ube, where your resume is the source of truth.
colors:
  ube-50: "#f7f3fc"
  ube-100: "#eee6f8"
  ube-200: "#dccdf0"
  ube-300: "#c2a9e2"
  ube-500: "#8061bb"
  ube-600: "#6a47a6"
  ube-700: "#573a8c"
  ube-800: "#452e70"
  ink: "#1f1830"
  muted: "#5d546e"
  subtle: "#6b6280"
  line: "#e7e1ef"
  canvas: "#fbfafd"
  white: "#ffffff"
  ok: "#1e7a4f"
  ok-bg: "#e6f4ec"
  warn: "#7a5200"
  warn-bg: "#fff3d6"
  bad: "#b42318"
  bad-bg: "#fdecea"
typography:
  score:
    fontFamily: "ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "44px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  headline:
    fontFamily: "ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  wordmark:
    fontFamily: "ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1
  stat:
    fontFamily: "ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "tnum"
  title:
    fontFamily: "ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: "ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.4
  caption:
    fontFamily: "ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.3
rounded:
  control: "8px"
  card: "12px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.ube-600}"
    textColor: "{colors.white}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.ube-700}"
  button-primary-disabled:
    backgroundColor: "{colors.ube-300}"
  button-secondary:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "36px"
  button-secondary-hover:
    backgroundColor: "{colors.ube-50}"
  button-ghost:
    textColor: "{colors.ube-700}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "36px"
  button-ghost-hover:
    backgroundColor: "{colors.ube-50}"
  button-danger:
    backgroundColor: "{colors.white}"
    textColor: "{colors.bad}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "36px"
  button-danger-hover:
    backgroundColor: "{colors.bad-bg}"
  icon-button:
    textColor: "{colors.muted}"
    rounded: "{rounded.control}"
    size: "36px"
  icon-button-hover:
    backgroundColor: "{colors.ube-50}"
    textColor: "{colors.ube-700}"
  text-field:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "36px"
  card:
    backgroundColor: "{colors.white}"
    rounded: "{rounded.card}"
    padding: "16px"
  pill-count:
    backgroundColor: "{colors.ube-50}"
    textColor: "{colors.ube-700}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  chip-skill:
    backgroundColor: "{colors.ube-50}"
    textColor: "{colors.ube-800}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.pill}"
  status-ok:
    backgroundColor: "{colors.ok-bg}"
    textColor: "{colors.ok}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: "4px 8px"
  status-warn:
    backgroundColor: "{colors.warn-bg}"
    textColor: "{colors.warn}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: "4px 8px"
  banner-info:
    backgroundColor: "{colors.ube-50}"
    textColor: "{colors.ube-800}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
  top-bar:
    backgroundColor: "{colors.white}"
    height: "56px"
    padding: "0 8px"
---

# Design System: FitLetter

## Overview

**Creative North Star: "The Calm Ube Assistant"**

FitLetter is a narrow, quiet working panel that sits beside a job post for long sessions. The system plays the side-panel category straight: white cards on a faintly ube-tinted canvas, hairline borders, one deep ube for the action that moves you forward, and a pale ube wash for anything selected or informational. Nothing competes with the content; the user's own resume, shown as clear countable sections, is the loudest thing on screen.

Density is compact, sized for a mouse in a narrow desktop side panel: 36px controls, 14px card padding, 16px gutters, 12px gaps between cards. Small in-card actions drop to 32px. No control goes below the 24px WCAG target minimum. Hierarchy comes from weight and size inside one system UI stack, never from color blocks or decoration. Status color is strictly semantic: green means saved or checked, amber means needs your review, red means an error. Motion is restrained to a single authored moment, a short settle-in when each screen appears, plus quick state feedback on controls.

**Key Characteristics:**
- Pastel Ube on white: ube-tinted neutrals, one deep ube action color.
- Flat white cards with 1px hairline borders, no shadows.
- System UI type, five working sizes from 12px to 22px.
- Sticky top bar and sticky bottom action bar frame a scrolling middle.
- 36px standard control height; 32px for small in-card actions; never below 24px.

## Colors

A single hue family (ube, a soft violet) carries brand, action, and selection; everything else is near-neutral with a violet undertone, plus three semantic status pairs.

### Primary
- **Deep Ube** (ube-600): primary button fill, focus outline, text caret, active dropzone border, the placeholder mark. The one color that means "act here."
- **Pressed Ube** (ube-700): primary hover, ghost-button text, icon-button hover text, pill and count text.
- **Midnight Ube** (ube-800): text on the pale ube wash (info banners, skill chips) where extra contrast is needed.
- **Soft Ube** (ube-500): spinners and small decorative file icons only.

### Secondary
- **Ube Wash** (ube-50): selected rows, hover fills, count pills, plan pill, info banners, icon tiles.
- **Ube Mist** (ube-100): stronger wash for the upload icon tile and chip-remove hover.
- **Ube Veil** (ube-200): text selection, scrollbar thumb, focus ring halo on fields, chip borders, idle dropzone border.
- **Ube Haze** (ube-300): hover border on fields and secondary buttons; disabled primary fill.

### Neutral
- **Ink** (ink): all primary text and headings.
- **Muted Plum Grey** (muted): helper lines, field labels, secondary meta, idle icon buttons.
- **Subtle Plum Grey** (subtle): placeholders, hints, chevrons, disabled text.
- **Hairline** (line): every card border, divider, top/bottom bar rule.
- **Lilac Paper** (canvas): the page background behind cards.
- **White** (white): cards, fields, buttons, bars (bars at 95% opacity with a light blur).

### Status
- **Saved Green** (ok / ok-bg): "Checked" pills and saved banners.
- **Review Amber** (warn / warn-bg): "Needs a check" pills, unsaved-changes line, empty-parse warning.
- **Error Red** (bad / bad-bg): error banners, danger buttons, the delete-account zone border (red at 25% alpha).

### Named Rules
**The One Deep Ube Rule.** Only primary actions, focus, and the caret use Deep Ube as a fill or outline. Everything else that is ube is a wash (50 to 300) or text (700 to 800).

**The Semantic Status Rule.** Green, amber, and red appear only to report state: saved, needs review, error. Never as decoration or category color.

### Dark mode ("Ube at night")

Settings → Appearance offers Light, Dark and Auto (follows the computer; the default). Dark keeps every role and turns the lightness around: a deep plum canvas (#15121c), cards one step lighter (Surface #1d1927), a quiet violet wash (ube-50 #272035), light ink (#ede9f5) and light ube text for links (ube-700 #c7b3f0). Deep Ube stays the only action fill (#7552c4, white text 5.6:1); its hover is lighter (#8462cf) instead of darker. Status colours stay semantic, lifted for dark (ok #5cc995, warn #e8b85a, bad #ff8f85 on their deep tints). Every text pair is 4.5:1 or better. The overrides live in `:root[data-theme="dark"]` in `extension/src/sidepanel/styles.css`; components never hard-code white, they use `bg-surface`.

## Typography

**Body Font:** System UI stack (ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif)

**Character:** One native face, so the panel reads as part of the browser. Hierarchy is built from weight (400 / 500 / 600 / 700) and a tight size ramp, with slight negative tracking only on the largest sizes.

### Hierarchy
- **Score** (700, 44px, line-height 1, tabular numerals): the match score only, one per screen. Nothing else uses this size.
- **Headline** (700, 22px, 1.25, -0.01em, balanced wrap): one screen title per screen, directly under the top bar.
- **Stat** (700, 20px, line-height 1, tabular numerals): section counts on the resume card.
- **Title** (600, 16px): card and section-panel titles, the upload prompt. The placeholder wordmark uses its own 17px step (700) until the brand logo replaces it.
- **Body** (400, 15px, 1.5): base size for the panel, buttons (at 600), and field values. Screen helper lines are body in muted.
- **Body Small** (400, 14px): card descriptions, banners, chips, empty-state text.
- **Label** (500, 13px): field labels and card meta labels in muted, sentence case; the same size at 600 in ube-700 for pills.
- **Caption** (600, 12px): status pills and stat captions.

### Named Rules
**The Sentence Case Rule.** All labels, pills, and headings are sentence case at normal tracking. Hierarchy never relies on uppercase or letter-spaced small text.

**The Tabular Count Rule.** Any number that counts something (section counts, stats) uses tabular numerals.

## Layout

A single column inside a 320 to 500px Chrome side panel. A sticky 56px top bar (white at 95%, blur, hairline bottom) holds the wordmark left and the plan pill plus settings right. Each screen opens with a heading block (16px sides, 20px top, 16px bottom): headline plus one helper line. Content follows as a vertical stack of cards with 12px gaps and 16px side gutters, 24px bottom padding. The primary action lives in a sticky bottom action bar (white at 95%, blur, hairline top, 16px x 12px padding) and runs full width.

Spacing rhythm is a 4px base used mostly at 4, 8, 12, 16, and 24px; 12px is the default gap between fields and between cards. Two-up field grids (email and phone) collapse to one column below 420px; start/end date pairs stay two-up.

**The Pinned Action Rule.** A screen's primary action sits in the bottom action bar, full width, not floating mid-content.

## Elevation & Depth

The system is flat. No box-shadows exist anywhere in the build. Depth comes from three tonal layers: the Lilac Paper canvas, white cards with 1px Hairline borders, and translucent white bars (95% with a small backdrop blur) that let content scroll beneath the sticky top and bottom bars. Selection and hover add the Ube Wash fill instead of lift.

**The Hairline Not Shadow Rule.** Separate surfaces with a 1px Hairline border or a tonal fill; never with a drop shadow. The one exception is the floating logo and panel (`extension/src/content/floating.ts`): they sit on other sites' pages, where a shadow separates them from content we don't control.

## Shapes

Two radii carry the system: gently rounded controls (8px) for buttons, fields, icon buttons, icon tiles, and banners; slightly softer cards (12px) for cards, section panels, and the dropzone. Pills and chips are fully round. The sign-in hero tile is the one 16px corner. Borders are 1px hairlines; the upload dropzone alone uses a 2px dashed Ube Veil border that turns Deep Ube while dragging or focused.

## Components

### Buttons
Calm and solid; one weight of press feedback for all.
- **Shape:** gently rounded (8px), 36px minimum height, 14px side padding, 14px semibold label, 6px icon gap. Small size (inside cards and notices): 32px, 12px padding, 13px label.
- **Primary:** Deep Ube fill, white text; hover Pressed Ube; disabled Ube Haze. Shows an inline spinner while loading.
- **Secondary:** white with Hairline border and Ink text; hover adds Ube Haze border and Ube Wash fill.
- **Ghost:** no fill, Pressed Ube text; hover Ube Wash. Used for "Replace" and "Add a job" style additive actions.
- **Danger:** white with red border at 40% alpha and Error Red text; hover Error Red wash.
- **Press:** all buttons scale to 0.97 on press (icon buttons 0.94) over 150ms ease-out; color transitions share the 150ms timing.

### Icon Buttons
- 36px square, 8px radius, Muted Plum Grey icon at 20px; hover Ube Wash with Pressed Ube icon. Always carry an accessible label and title.

### Chips and Pills
- **Count / plan pill:** Ube Wash fill, Pressed Ube 13px semibold text, fully round.
- **Status pill:** status-bg fill, status text color, 12px semibold, 14px leading icon, fully round.
- **Application status pill:** 12px semibold, fully round. Drafted is a Hairline outline on Canvas in Muted; Applied is Ube Wash with Pressed Ube; Interview is Ube Veil with Midnight Ube; Offer uses the ok pair; Rejected is a Hairline outline in Subtle. Rejected is never red: red reports errors, and a rejection is not one.
- **Filter chip:** 36px pill, Hairline border on white, 14px medium Muted label with a Subtle tabular count. Selected: Ube Veil fill, Ube 300 border, Midnight Ube text. Chip rows scroll sideways with the scrollbar hidden.
- **Selection (status choices, plan cards):** selected items use an ube wash with an Ube 300 border, never a Deep Ube fill (The One Deep Ube Rule).
- **Skill chip:** Ube Wash fill, Ube Veil border, Midnight Ube 14px text, fully round, with a round 36px remove button (hit area extended beyond the visible circle).

### Cards / Containers
- **Corner Style:** 12px.
- **Background:** white on the Lilac Paper canvas.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** 1px Hairline.
- **Internal Padding:** 16px. Internal dividers are Hairline rules with 12px above content.
- **Icon tile:** a 40px Ube Wash square (10px radius) with a Deep Ube 20px icon leads informational cards.

### Section Panel (signature)
The resume-review accordion. A card whose header is a full-width 52px button: 16px semibold title, a count pill, and a chevron that rotates 180 degrees over 200ms. Header hover is Ube Wash. The open body sits below a Hairline rule with 16px padding. List items inside are 48px rows (semibold title plus muted 13px meta, both truncated) with a trailing delete icon button; the open row takes the Ube Wash fill and expands its fields beneath.

### Inputs / Fields
- **Style:** white, 1px Hairline border, 8px radius, 36px minimum height, 12px side padding, 14px Ink text, Subtle placeholder. Label above in 13px medium Muted; hint below in 13px Subtle. Text areas start at 96px with relaxed leading.
- **Hover:** border to Ube Haze.
- **Focus:** border to Deep Ube plus a 2px Ube Veil ring (replaces the global outline).

### Banners
- 10px radius, 10px x 12px padding, 14px snug text, no border. Tones: error (role alert), warn, ok, info (Ube Wash with Midnight Ube text).

### Navigation
- **Top bar:** sticky, 56px, white at 95% with blur and Hairline bottom. Back icon button on sub-screens, wordmark (17px bold), then plan pill and settings icon button pushed right.
- **Action bar:** sticky bottom, same material with a Hairline top; may carry a one-line 13px status note above the full-width button.

### Motion
- Each screen settles in once: opacity from 0 and 6px rise over 260ms on an expo-out curve. Under reduced motion the entrance is removed and all transitions drop to 0ms.

## Do's and Don'ts

### Do:
- **Do** reserve Deep Ube (ube-600) for primary action fills, focus outlines, and the caret.
- **Do** use the Ube Wash (ube-50) for selected, hover, and informational states.
- **Do** keep controls at 36px (32px for small in-card actions); keep cards tight so the job and its action fit on one screen.
- **Do** separate surfaces with 1px Hairline borders on white cards over the Lilac Paper canvas.
- **Do** pin each screen's primary action full width in the sticky bottom action bar.
- **Do** keep status color semantic: green saved, amber needs review, red errors.
- **Do** use tabular numerals for any count.
- **Do** use the 10px radius for controls and 12px for cards.

### Don't:
- **Don't** add box-shadows to cards, buttons, or bars; the system is flat.
- **Don't** introduce a second accent hue alongside ube.
- **Don't** use green, amber, or red decoratively.
- **Don't** set labels or headings in uppercase or letter-spaced small text.
- **Don't** treat the current wordmark mark as final brand art; it is a placeholder until the real assets arrive.
