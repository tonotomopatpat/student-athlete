# 15. UI polish: layout, spacing and positioning

Status: approved and built Dec 11, 2026 (phone top bar as icons; Delete inside the edit dialog).

Step 15 of the [feature list](README.md). Size M; database change: no.

## What stays

The PySports dark look (tiles, rows with pills, icon month calendar, round corners), crimson, the course cards, course header and topic sidebar, and the normal top bar. No logic, data or API changes. This is placement and spacing, not a new look.

## How this was found

Every signed-in page screenshotted on a phone (390 × 844) and a laptop (1280 × 800), on a scratch database with a realistic student (6 weekly classes and trainings, 5 games, an exam, 2 deadlines, 4 quizzed topics, 1 flashcard set). The design detector found no rule breaks in `frontend/src`; it doesn't judge layout, so the list below is from looking. Single-context review (no second reviewer).

## Findings

P1 = hurts a daily task; P2 = wastes space or confuses; P3 = finish.

| # | Where | Problem | Fix |
|---|---|---|---|
| F1 | Today | **What's due is missing.** Today loads only today and tomorrow, so "Problem set 3, due Sunday" and "5 flashcards due" never show. The summary says just "1 training". | A **Due** tile: deadlines in the next 7 days and "Review 5 flashcards", each a row with a pill ("in 2 days"). The summary line counts them. Data already exists. |
| F2 | Today, Progress, Subject | **Topic rows are too tall on phone.** The Practice button sits on its own line, so each topic takes ~150 px; the mastery bar is short and its % floats far away. | One compact row: title and subject on the left, % and a small Practice button on the right, a full-width thin bar under the title. About half the height. |
| F3 | Today head | "1 training" pill, then **Open Plan alone on its own line**; the date heading carries no context. | Date heading with Open Plan on the same line (right); the summary pills wrap under it. |
| F4 | Phone top bar | **Two navigation bars.** Progress, News, Alerts and Me are small gray text links squeezed into the top bar, on top of the 5-tab bottom bar. Easy to miss, hard to tap. | Top bar on phone: wordmark left; right: icon buttons for Progress, News, Alerts (with count badge) and your initials circle for Me, each 44 px with a label for screen readers. Desktop unchanged. |
| F5 | Study | **Cards are tall on phone:** a 90 px banner holding only the code, then a full-width button; 1.5 cards per screen. On desktop, 2 fixed-width cards leave most of the row empty. | Banner 48 px on phone; Practice button on the same line as "Next: …". Grid fills the row on desktop (cards stretch, 280 px minimum). |
| F6 | Subjects | **First result starts 450 px down on phone:** 3 action buttons on 2 lines, then search, then 3 filters. | One "Add" button with a menu (syllabus, new subject, request); filters behind a "Filters" button that shows how many are on. Search stays. |
| F7 | Subject page | **The topic list is below the fold on phone.** The banner repeats the code in huge type; the facts table shows low-value rows ("Notes 0", "Kind: Sample subject"). | Banner 48 px on phone; facts as one pill line; topics right after the buttons. Course header stays. |
| F8 | Plan list | **Edit and Delete in crimson on every row**, Delete as loud as Edit; on long rows they drop to a second line. Past one-off games stay in the list forever. | Rows open the edit dialog on tap; Delete moves inside it. List split into **Weekly**, **Coming up**, **Past** (Past collapsed). |
| F9 | Plan, phone | The round **+ button covers the last rows** of the list. | Bottom padding the height of the button. |
| F10 | News | Page title "News" and section title "Announcements" are **almost the same size**, with a big gap: two headings in a row. | Section titles one step smaller; tighter gap. |
| F11 | Progress | **"Trend" looks like a tag, not a button**, next to the "0/6 correct" pill. | Trend as a small button with a chart icon. |
| F12 | Me | One field per row; **Study from / Study until** take two full rows. | Side by side; settings grouped (Schedule, Reminders, Appearance). |
| F13 | All pages | **Spacing varies page to page** (section gaps from 24 to 64 px). | Three steps: inside a tile 12 px, between rows dividers, between sections 32 px phone / 40 px desktop. |
| F14 | Desktop top bar | Inactive links are **low-contrast gray at 14 px**. | One step lighter; active link stays white and underlined. |

## Build steps (each one you can look at)

1. **Shared pieces:** compact topic row (F2), spacing steps (F13), top-bar contrast (F14), + button padding (F9).
2. **Today:** heading line (F3), Due tile (F1), compact rows.
3. **Study, Subjects, Subject, Topic:** card and banner heights (F5, F7), Subjects actions and filters (F6).
4. **Plan list:** tap to edit, Delete in dialog, Weekly / Coming up / Past (F8).
5. **Phone top bar, Progress, News, Me** (F4, F10, F11, F12).
6. **Checks:** type check, unit tests, Playwright with the accessibility scan, and before/after screenshots on phone and laptop.

**Risk:** MEDIUM (every page's layout changes; no logic or data). Step 4 changes where Delete is, so its Playwright test moves with it.

## Decisions

1. **Phone top bar (F4):** icon buttons (recommended), or keep the text links.
2. **Plan list (F8):** Delete inside the edit dialog (recommended), or keep a Delete button on each row but quieter (gray).

## As built

- **Shared:** `TopicRow` in `ui.tsx` (compact topic row); `PageHeader` keeps its buttons on the title's line; inactive top-bar links one step lighter.
- **Today:** Open Plan beside the date; a "cards to review" pill; a **Due** tile (deadlines in the next 7 days, flashcard sets with cards due) under Study next; deadlines no longer repeat in the Schedule and Tomorrow lists; topic and subject rows use `TopicRow`. The schedule request now covers 8 days.
- **Study:** shorter banner on phones; "Next: …" and its button on one line.
- **Subjects:** on phones one **Add** button (dialog with the three choices) and a **Filters** button; desktop unchanged.
- **Subject page:** shorter banner on phones; the facts panel moves below the topics under the xl breakpoint. **Topic page:** compact course header; the code joins the count line.
- **Plan list:** rows open the edit dialog (Delete is there); grouped Weekly, Coming up, Past (collapsed).
- **Phone top bar:** Progress, News (and Team) as icons, Alerts as a bell with a count badge, initials for Me. `BellIcon` added back.
- **Progress:** Trend drawn as a button with a chart icon. **News:** smaller section titles, tighter gaps. **Me:** Study from and until side by side.

**Not done, on purpose:**
- F5 desktop: stretching 2 Study cards to fill the row made them about 600 px wide, which looked worse; kept 3 columns.
- F9: the page already has bottom padding for the + button.
- F12 grouping of Me settings into sections.
- The Deadlines list on Plan still has a Delete text button on each row (it wasn't in this plan).
