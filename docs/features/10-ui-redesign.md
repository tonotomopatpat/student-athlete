# 10. Warmer look, real calendar, add-a-subject steps

Status: steps 1 to 4 built Dec 9, 2026 (colors, dark mode, page shell; Plan calendar; add-subject steps; pass over the other pages)

Step 10 of the [feature list](README.md). Size L; database change: no. Frontend only.

**Why:** the app works but looks plain: flat white pages, navy bands, one dialog for everything. The open-source study app OpenTutor showed three things worth learning from. We take the idea behind each, not its look: no copying of its name, logo, text, font, sage color or layouts.

| What OpenTutor does | The idea we take | Ours |
|---|---|---|
| Warm off-white page with white cards on top, soft corners | Layers: the page and the things on it are different surfaces, so a screen has depth without decoration | Warm light ground, white cards, softer corners; crimson stays the one action color |
| Light and dark themes | Dark mode | A dark theme for every screen; follows the phone's setting, with a switch on Me |
| A plan tab that is a real month grid | A calendar should look like a calendar | Week grid with hours, plus a month grid, with a switch |
| Adding a course is a page with numbered steps | Creating something takes a few clear steps, each on its own | "New subject" becomes a 3-step page |

## 1. Colors and dark mode

- **Light:** a warm off-white page, white cards, softer borders and corners, more space inside cards. The navy page bands go; page titles sit on the page.
- **Crimson stays** and keeps its one job: buttons, links and "you are here". Mastery, subjects and calendar kinds use their own colors, always with a text label too.
- **Calendar kinds** get fixed colors used everywhere (calendar, Today, Plan list): class, training, game, exam, travel, study block, deadline.
- **Dark:** charcoal page, slightly lighter cards, a lighter crimson so it stays readable. Every color gets a dark value, checked for contrast.
- **Switch:** Me → Appearance: Match device (default), Light, Dark. Saved in the browser, so no database change.
- **Typeface:** Archivo (SIL Open Font License), self-hosted in `frontend/src/assets/fonts/`, slightly narrowed for headings, times and day numbers. Chosen in step 0 (direction "Heat sheet").

## 2. Plan page: a real calendar

**Week view** (default on laptops)
- Seven day columns, hours down the side (6 AM to 11 PM, scrolls to now). Each class, training, game and study block sits at its real time and length, so free time is visible at a glance.
- A line marks the current time. Deadlines show at the top of their day.
- Tap an event: its details, with Edit and Delete (existing dialogs). Tap an empty hour: "Add commitment" with that day and time filled in.
- Overlapping events sit side by side, up to 3 across; a bigger pile shows 2 plus a "+N" button that lists the rest.

**Month view**
- A grid of days. Each day shows up to 3 colored chips (kind + title), then "+2 more". Today is marked; deadlines stand out.
- Tap a day: the week view opens on that day.

**On phones:** the week view shows one day with arrows and a row of day buttons; the month view shows dots instead of chips.

**Kept:** Re-plan, Add commitment, study hours, the list of open study blocks. Week | Month switch, Today button, previous and next.

**Data:** the existing schedule endpoint already accepts any range up to 62 days. No backend change.

## 3. Add your own subject in steps

"New subject" opens a page (`/learn/subjects/new`, so the Subjects tab stays marked) with a step bar:

1. **Basics:** name, category, description. Duplicate names are caught here.
2. **Topics:** type them (Enter starts the next one; pasting a list adds one per line), or read them from a syllabus (the existing syllabus reader). Reorder with up and down. Repeated topic names are caught here.
3. **Lessons (optional):** upload lesson files to the new subject, or skip.

The subject is created when step 2 is confirmed, so leaving early leaves nothing behind. Step 3 ends with "Open subject". "Start from your syllabus" opens the same page at step 2 with the syllabus option chosen.

## 4. Order of work

0. **Pick the typeface and one signature detail**, on two or three mock screens of the Plan week view, before any code. You choose.
1. Colors, dark mode and the page shell (top bar, phone tab bar). Every page changes a little here.
2. Plan calendar (week, month, phone).
3. Add-a-subject steps.
4. A pass over the other pages (Today, Subjects, subject, topic, Progress, Flashcards, Me) for the new surfaces in light and dark.

Each part is checked before the next: type check, unit tests, the Playwright flows, and screenshots at phone and laptop width in light and dark.

## Checks

- Every button name the Playwright tests use still exists ("New subject", "Create subject", "Start from your syllabus", "Add commitment", "Plan" and the rest).
- A week with no events, a day with 6 overlapping events, a 3-hour game, a travel day, long titles.
- Contrast passes in both themes; colors are never the only signal.
- Moving through the add-subject steps by keyboard; Back keeps what was typed.

## You decide

- Step 0: the typeface and signature detail, from the mock screens.
- Whether this comes before or after features 3b to 9. It changes no data, so it can run alongside them, but the pilot (from about Feb 8, 2027) should start on the final look.

## Risk

MEDIUM: every screen changes how it looks; no data, API or mastery change. Each part is its own commit, so one can be undone alone.

## Done when

On a phone and a laptop, in light and dark: the Plan page shows this week as a calendar with real times, the month view works, a new subject can be made through the steps, and every existing test passes.
