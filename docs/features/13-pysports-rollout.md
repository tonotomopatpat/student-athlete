# 13. PySports look: rollout to the whole app

Status: approved Dec 11, 2026 (dark by default, crimson, no footer when signed in, charts later). Built Dec 11, 2026, steps 1 to 6. The week load chart stays for later.

Size L (6 steps, with a review stop after Today); database change: no. Frontend only: no API, route, BKT, Q-learning, Leitner or scheduler change. No new packages.

Follows the [Plan page trial](12-pysports-look.md).

## What you kept, and what's rolled out

You liked these on Plan (Dec 11, 2026), so they go to every page:

| Kept piece | Rolled out as |
|---|---|
| **Dark layers, no borders:** near-black page, dark-gray tiles, lighter gray when selected or hovered | The app's look everywhere: boxes become tiles, and borders are removed except where they separate list items |
| **Round corners** | One corner size for tiles, rows, cards and dialogs; full pills for chips, switches and buttons |
| **Positioning:** big bold heading at left, arrows and actions at right, content below | One **page head** on every page. It replaces the big header bands on 9 pages. |
| **Rows with pills:** icon · bold title · small gray line · pills at right | One **row** for every list in the app (examples below) |
| **Icon month calendar and day list** | Plan as is; Today reuses the same day list |
| **Icons** for class, training, game, exam, travel, study | Reused wherever those things appear |

**Not rolled out:** the PySports top bar (you rejected it). The normal top bar stays everywhere, in the dark colors.

## Shared pieces, built once

Taken out of the Plan trial into `components/ui.tsx`, so every page uses the same ones:

- **PageHead:** bold title, optional arrows, actions on the right. On phones the actions wrap below.
- **Tile:** a rounded dark-gray block, optionally with a heading.
- **Row:** icon, bold title, gray subline, pills, and an optional action. It can be a link, a button or plain.
- **Pill:** time, duration, count, percentage or tag. Numbers line up.
- **Forms and dialogs:** rounded dark fields with no borders, and the same switch pill as Plan.

## Page by page

**Today**
- Page head: "Friday 11", with summary pills under it (classes, training, free time).
- **Study next** tile with the accent outline (like the selected day on Plan): topic, subject, time pill, duration pill, Why, and Start / Not now.
- **Today's list:** the same day list as Plan, replacing the hour timeline.
- **Weakest topics** as rows: topic bold, subject below, then a mastery % pill and an answered-count pill, then Take quiz / Practice.
- **Your subjects** as rows with a mastery pill. Not quizzed yet as rows.

**Study and Subjects:** **course cards stay** (your rule). They become rounded dark tiles with the subject-color strip and a bold name, pills for topics and quizzed, a mastery bar and the action button. Subjects' search and filters become dark pill fields.

**Subject:** page head with Enroll / Leave / Edit on the right. Course header and topic sidebar kept as tiles. Topics as rows with a mastery pill and the next action. Lessons as rows.

**Topic:** page head with the main action. Mastery in a tile, then Notes and Questions as tiles.

**Flashcards**
- **Sets** as rows: title, subject, then card-count and "12 due" pills.
- **Set page:** cards as rows.
- **Editor:** dark fields.
- **Review:** one big rounded card, with the answer buttons as large pills.

**Quiz and activity:** each answer option is a big rounded tile; the selected one gets the accent outline. A progress pill shows "4 of 10".

**Progress:** one tile per subject. Inside it, topic rows with a mastery pill and bar, plus answered and accuracy pills.

**Alerts:** rows with an icon, the bold title, and a time pill ("2 h ago").

**Me:** settings grouped in tiles, with dark fields.

**Team:** reports and requests as rows with student-count and status pills.

**Sign-in and add a subject:** a centered tile with dark fields. The add-a-subject steps become pills.

## How it gets built

| Step | What | You see |
|---|---|---|
| 1 | Colors become the app's theme (no longer Plan-only). Shared pieces go into `ui.tsx`, and Plan switches to them with no visible change. | Every page turns dark; the layouts are still old |
| 2 | Today | **Stop: you review Today before anything else continues** |
| 3 | Study, Subjects, Subject, Topic | Cards and rows |
| 4 | Flashcards (list, set, editor, review), quiz, activity | Big rounded answer tiles |
| 5 | Progress, Alerts, Me, Team, sign-in, add a subject | Everything matching |
| 6 | Checks: unit tests, Playwright with the accessibility scan, screenshots of every page on phone and laptop on a scratch database. Remove the Plan-only trial code and the blue switch. Update DESIGN.md. | Before and after |

Playwright button names stay the same. All checks use a scratch database.

## You decide

1. **Dark for everyone by default?** I recommend yes, matching what you liked. Light stays in Me → Appearance, with the same layout on light gray tiles.
2. **Accent:** crimson (now) or blue (`?accent=blue`)? You've seen both. I recommend crimson; the switch is removed in step 6.
3. **Footer:** hidden on Plan in the trial. I recommend removing it from every signed-in page (it repeats the top bar) and keeping it on sign-in.
4. **Charts:** the PySports phone stats screen (weekly load bars) wasn't part of the trial. Add a "Week load" chart tile to Progress in step 5, built only from data the app already has? I recommend leaving it for later.

**Risk:** MEDIUM. Every page changes its look, but no logic or data. There's a review stop after Today, and tests guard the workflows.

## As built so far (Dec 11, 2026)

- **Step 1:**
  - The PySports colors are now the app's dark theme, and dark is the default when nothing is saved (`lib/theme.ts`, `index.html`). Light and "Match device" are still in Me.
  - New tokens: `accent-fill` (solid buttons, switch pills, badges, with white text) and `mark-study` / `mark-due`.
  - The Plan-only trial scope and `?accent=blue` are removed. The footer shows only on sign-in.
  - Shared `PageHeader` (restyled), `Tile`, `Pill` and `Row` live in `ui.tsx`. `Panel` is restyled as a tile.
  - Plan's day list uses `Row` and `Pill`.
- **Step 2, Today:**
  - Page head "Friday 11" with pills for the day's classes, training, study blocks and deadlines, plus "Next at…".
  - **Study next** tile with the accent outline.
  - **Schedule** and **Tomorrow** day lists, same rows as Plan; these replace the hour timeline.
  - Weakest topics, Not quizzed yet and Your subjects as tiles with flat rows.
- **Checks:** type check, Vitest (35), Playwright (6, the accessibility scan now runs on dark), screenshots at 1280 and 375 px on a scratch database (since deleted).
- **Steps 3 to 5** (after the user approved Today):
  - **Study, Subjects:** course cards kept, as dark rounded tiles with pills for topics, mastered, category and enrolled. Filters are round.
  - **Subject:** facts as pills; topics in a tile with mastery, a questions pill and a Practice / Take quiz button.
  - **Topic:** course header and topic sidebar kept; the current topic gets the accent outline. Mastery and the next action sit in an outlined tile; previous and next are round buttons.
  - **Flashcards:** sets are rows with "due today", cards and edited pills. Card lists sit in a tile.
  - **Quiz:** answers are rounded tiles; the chosen one gets the accent outline.
  - **Progress, Alerts, Team, Me, sign-in:** lists in tiles, pills for counts and status, heavy headings. Me's appearance switch uses the solid crimson pill.
  - All headings use the heavy, normal-width cut (`font-display` changed in `index.css`). Fields are dark `bg-muted` with rounded corners.
- **Step 6 checks:** type check, Vitest (35), Playwright (6) and screenshots of every page at 1280 and 375 px on a scratch database (since deleted). No page scrolls sideways on phone.
- **Left as is:** `MonthGrid` in `PlanCalendar.tsx` and `BellIcon` are unused but kept; small inner corners (calendar chips, icon buttons) stay smaller on purpose.
