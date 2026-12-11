# 12. PySports look: trial on the Plan page

Status: trial built Dec 11, 2026, waiting for the user's verdict (keep and roll out, change, or remove).

Size M; database change: no. Frontend only: no API, route, scheduler or other page changes. No new packages.

**Goal:** copy what's in your PySports screenshot (the calendar first, then how the buttons look, the layout and the positioning) onto our **Plan page only**. If you like it, a later plan rolls it out to the whole app. If you don't, it's removed with one change.

**How it stays a trial:** the new look switches on only while you're on Plan, including the top bar and the phone tab bar on that page. Every other page stays exactly as it is now.

**Not copied:** PySports' name, logo, its exact icons, and its "AI" tab.

## What it will look like (tablet and desktop)

Top to bottom, matching the screenshot:

1. **Top bar**
   - Left: the "Thesis" wordmark, thin and letter-spaced.
   - Center: the page links as plain text. The current page is white and bold; the others are gray.
   - Right: the alerts bell and a round avatar with your initials (opens Me).
   - A thin line under the bar. Near-black background.
2. **Month heading:** "December 2026" in large extra-bold white, with the ‹ › arrows right after it in the accent color. Week | Month and Re-plan go at the far right.
3. **Weekday row:** seven rounded pills, "SUN MON TUE…" in gray capitals. Today's pill is white, bold and slightly lighter.
4. **Day tiles:** a 7-column grid of same-size rounded dark tiles with small gaps.
   - The day number is centered at the bottom, in gray.
   - Small white icons in the middle, one per commitment that day: class, training, game, exam, travel.
   - A **green dot** in the top-right corner when a study block is placed that day.
   - A **colored corner flag** in the top-left when a deadline is due that day.
   - On **competition days**, the short title in white text instead of icons (like "COL 5 PYT 3" in the screenshot).
   - Days outside the month are empty space, no tile.
   - **Selected day:** a 2 px accent outline with a dark accent fill.
5. **Day heading:** "Thursday 11" in large extra-bold white.
6. **Day list:** one full-width rounded dark tile per item, in time order.
   - Left: kind icon and the **bold white title**.
   - Right: a **time pill** ("02:30 PM"), a **duration pill** with a stopwatch ("0:45"), then a **tag pill** (Class, Training, Game, Exam, Travel, Study).
   - Study blocks show the topic as the title.
   - Tapping a row opens it, the same as now.

## On the phone

- The same heading, weekday pills and tiles, smaller. Each tile shows up to 2 icons, then "+1".
- **Week | Month** as the screenshot's top pills: a solid accent pill for the active one, plain text for the other.
- A **round accent button** in the bottom right adds a commitment, like the round button in the screenshot.
- The **bottom tab bar** as in the screenshot: icon above the label, the active one in the accent, near-black background.

## Buttons and pills (as in the screenshot)

| Thing | Look |
|---|---|
| Main button (Re-plan, Save) | Solid accent, white text, rounded |
| Switch (Week \| Month) | Dark track; the active option is a solid accent pill |
| Info pills (time, duration, tag) | Small dark-gray rounded chips, white text, numbers lined up |
| Text actions (like "+ Add") | Accent-colored text with an icon, no box |
| Arrows ‹ › | Accent-colored chevrons, no box |

## What stays the same

- **Week view:** our existing lanes, recolored dark to fit. The screenshot has no week view to copy.
- **Dialogs** to add or edit a commitment: same fields, dark colors.
- All data, buttons and actions work as now. Playwright button names stay.

## New icons

Drawn by us, no package: class, training, game, exam, travel, study, stopwatch, bell. Each one comes with a text tag or a screen-reader label.

## Not in this trial (later, if you like it)

The phone screenshot's **chart screen**: training load stacked bars, legend chips, the ⓘ button. It would become our Progress page in the rollout. It's left out here so the trial stays about the calendar.

## Checks

- **Screenshots:**
  - Tablet, phone and desktop, next to your PySports screenshot.
  - On a scratch database with a filled-in month: classes, training, a game, an exam, deadlines and study blocks.
- **Plan still works:** adding, editing and deleting a commitment, tapping a day, re-planning, and the arrows between months.
- **Tests:** unit tests and Playwright.
- **Contrast:** text and icons readable on the dark tiles.

## You decide

1. **Accent color:** the screenshot uses **blue**, and ours is **crimson**. I recommend building with crimson, plus a hidden switch so you can see it in blue too while reviewing. You pick after seeing both.

**Risk:** LOW to MEDIUM. Only the Plan page changes, it can be undone in one change, and no data or logic is touched.

## As built (Dec 11, 2026)

- **Theme scope:** `[data-look="pys"]` in `index.css`. `AppShell` sets it only while the path is `/plan`; `?accent=blue` adds `data-accent="blue"` for the blue preview.
- **Shell on Plan:** the PySports top bar was tried and **rejected by the user (Dec 11, 2026)**; Plan uses the normal top bar, in the dark colors. The phone tab bar is near-black, and the footer is hidden on Plan.
- **Kept by the user:** the icon month calendar, the day list with time pills, the positioning and the round corners.
- **Month:** `components/PlanMonth.tsx` (`TrialMonth`, `TrialLegend`, `DayList`). Month is now Plan's default view. Tapping a day shows its list below; the week view is unchanged apart from colors.
- **Phone:** round add button above the tab bar (same name, "Add commitment"); the desktop button hides below 768 px.
- **New icons** in `Icons.tsx`: class, training, game, exam, travel, other, study, stopwatch, bell.
- **To remove the trial:** drop `trial` in `AppShell`, the `[data-look="pys"]` block in `index.css`, and switch Plan back to `MonthGrid` (still exported from `PlanCalendar.tsx`).
- **Checks:** type check, Vitest (35), Playwright (6, including the accessibility scan of Plan on desktop and phone), and screenshots at 1194 and 375 px on a scratch database (since deleted).
