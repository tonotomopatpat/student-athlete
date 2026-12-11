# 11. Redesign 2: dense, modular, every screen answers a question

Status: **discarded Dec 11, 2026** by the user. Replaced by [12. PySports look](12-pysports-look.md). Kept only as a record.

Size L (built in 9 reviewable steps); database change: no. Frontend only: no API, route or algorithm changes.

Follows [10](10-ui-redesign.md), which you said still doesn't look good. The placement and layout feel off.

## Your brief, checked against the real app

You asked me to correct anything wrong. Most of the brief fits. These parts don't:

| The brief says | The app actually has | What the plan does |
|---|---|---|
| FSRS spaced repetition | **Leitner boxes** (`app/ml/leitner.py`): each card has a box and a due date | Shows due cards and "next review" dates. FSRS isn't added; that would change the algorithm. |
| No AI at all: no AI recommendations or generated material | The thesis **is** its own models: BKT (mastery), Q-learning (what to study next), and later **our own question generator**. The rule is no AI *APIs* and no pretrained models. | Keeps them and shows them plainly ("Why: …" under Study next). It adds no chatbot or assistant. |
| A "Learning profile" area | No such page. **Me** has study settings, appearance, reminders and account. | Me stays as it is. No new page. |
| Review history, retention, learning trends | Exists: **mastery over time per topic** (`/progress/topics/{id}`), answered and correct counts per topic, due cards per set, each card's box. Doesn't exist: a flashcard review log, retention rates. | Shows only what exists: a mastery line per topic, accuracy, due counts. No invented metrics. |
| Assignments, exams, competitions | All exist: deadlines (`requirements`, with due dates) and commitment kinds class, exam, training, competition, travel, other | All are shown. Deadlines get a real place on Today, which they don't have now. |
| Conflict visibility | The planner places study only in free time, but two commitments can overlap | Overlapping commitments are drawn side by side and marked "Overlaps". It's display only; the scheduling rules don't change. |
| Avoid card layouts | You like the Harvard course catalog style (the CS50-type course cards), and PRODUCT.md says to keep the course cards, course header and topic sidebar | **Kept (decided Dec 10, 2026).** Subjects stay as course cards. The brief's rule is applied only to the other boxes (panels inside panels), not to the course cards. |
| Ten design books as references | I can't read them here, but I know their main principles. | I use their well-known rules: a grid (Müller-Brockmann), hierarchy through size and weight not color (Refactoring UI), one obvious next step (Krug), retrieval practice over rereading (Make It Stick). I won't claim more than that. |

## What's wrong now (audit)

1. **Study and Subjects don't say what makes them different.** Study is where you work through your enrolled subjects, each with its next topic. Subjects is the catalog: search, filter and enroll. Both show your enrolled subjects as the same cards, so on screen they look like the same page.
2. **Big band headers on 9 pages** (`PageBand`). A date or a page name in large type takes the top of the screen, where the data should be.
3. **Today repeats itself.** It has weakest topics, then "not quizzed yet", then your subjects. The same topics appear twice in three stacked boxes. Deadlines and due flashcards, the two most time-sensitive things, aren't on Today at all.
4. **Boxes inside boxes.** There are 25 `Panel`s and 22 `Surface`s: a white box on a tinted page, holding rows that are each another box. That's the "AI template" feel. Grouping comes from borders instead of alignment.
5. **No shared grid.** Each page picks its own widths (`26rem`, `9rem 14rem`, card grids of 2, 3 or 4 columns), so edges don't line up from page to page.
6. **Cards that don't line up.** Course cards change size and column count from page to page, and show different facts on Study and Subjects.
7. **Inconsistent rows.** Topic rows, subject rows, set rows and request rows each have their own layout, so the same kind of fact sits in a different place on each page.

## The first-look feel (your main concern)

Your words: "something is lacking, you know it when you first look at it." That first glance is the main goal of this redesign. Every other section serves it.

**Why the app feels unfinished at first glance (what I can name now):**

1. **No focal point.** Everything has about the same weight: same-size headings, same boxes, same gray text. The eye has nowhere to land, so the page reads as a template.
2. **Buttons that look switched off.** In dark mode the main button (for example "Sign in") is a faded pink that reads as disabled. A main action has to look pressable at first sight.
3. **Flat, empty-looking surfaces.** Tinted page, white box, gray rows, with lots of space and few facts. It feels like a skeleton waiting for content.
4. **Jumps while loading.** Text and boxes pop in and push things down. Even half a second of that feels cheap.
5. **No sense of who it's for.** Nothing on screen says "student-athlete at Arellano": no game day, no training, no real times. It could be any study app.
6. **Small details off.** Uneven spacing, icons of different weights, numbers that don't line up, corners that don't match. Each is tiny, but together they're what you "feel".

**What will give it the feel:**

- **One clear hero per screen:** the answer to that screen's question, set larger and bolder than everything else. On Today, Study next and the now line in the timeline. The rest steps back.
- **Confident actions:** a solid crimson main button with high contrast in both light and dark, one per area.
- **Athlete-aware details from real data:** a training, game or competition today changes the Today summary line ("Game at 4 pm, study before 2 pm"), and game days are marked in the calendar. These are facts, not decoration.
- **Numbers that look like a scoreboard:** big tabular figures for mastery, minutes and due counts, so the important numbers read first.
- **No jumping:** placeholder shapes the exact size of the content while it loads, and short state animations only (150–250 ms).
- **Craft pass:** one icon set at one weight, one corner radius, one spacing step, checked page by page.

**How we check the feel (not just "looks fine to me"):**

- **Critique first:** before R1, an independent design critique of today's screens names every first-glance problem, with screenshots. It's added to this list.
- **5-second test:** show a screenshot of Today to 3 classmates for 5 seconds. Ask: what is this app, and what should you do next? Pass = they can say both. Run on the old design and the new one.
- **Side by side** with your references (the Harvard catalog style, and any sites you name) at phone and desktop size.

### Reference: PySports (your pick, Dec 10, 2026)

A team-sports training app: a dark month calendar and day list on tablet, and training-load charts on phone. It's used for **the feel only**: its name, logo, icons, blue color and layout aren't copied, and its "AI" tab is ignored (no AI in our app).

**What gives it the feel, and how ours gets it:**

| In PySports | Why it works | In our app |
|---|---|---|
| Near-black page, slightly lighter tiles, no borders | Depth comes from layers, not lines, so it looks calm and expensive | Dark theme rebuilt as 3 surface steps (page, tile, raised). Light theme gets the same 3 steps. Borders only where needed. |
| Big, heavy headings ("Apr 2025", "Tuesday 1") | An instant focal point | Heavy Archivo for the page's one main heading and the selected day |
| Month as same-size day tiles with activity icons inside | You read a whole month of training at a glance | Plan's month view: same-size tiles. Inside each, small icons per kind (class, training, game, exam, travel) plus a dot when a study block is placed |
| Selected day outlined in the accent, its list right below | Tap a day and see that day, with no page change | Same on Plan: tap a day, its rows appear below the month. Crimson outline. |
| Rows: bold name, then time and duration in pill chips | Times line up and scan fast | Today and Plan rows: kind icon · bold name · time pill · duration pill. Study blocks get the same rows. |
| One bright accent for "selected" and "go"; color dots as a legend | Color means something, so nothing feels random | Crimson stays our only action color, made brighter in dark mode so it never looks disabled. Kind colors are always paired with a label. |
| Segmented switch and filter chips above a chart | Change the view without leaving the page | The Segmented switch already exists; it's reused for Week/Month and for Progress filters |
| Stacked bar chart of weekly training load | Numbers become a picture | A chart only from data we already have. Candidate: weekly study minutes per subject from completed sessions. R0 checks whether the data supports it; if not, there's no chart. |
| Phone: top tabs, bottom tab bar with icons | Thumb-friendly and familiar | Our phone tab bar stays, restyled to match |

**How it fits with the Harvard-style course cards:** both stay. PySports sets the feel for the screens about time and doing (Today, Plan, Flashcards, Progress). The course cards on Study and Subjects use the same tile surfaces, corners and type, so the two feel like one app.

**One small difference:** PySports writes weekdays in capitals ("MON"). Our sentence-case rule keeps "Mon".

## The idea

**Every screen answers one of three questions, and the answer is the first thing in the top-left:**

- **What do I do next?** Today, the Study next panel.
- **When can I study?** Plan, and the Today timeline.
- **How well do I know it?** Progress, and the mastery column on every topic row.

**Built from a few modules, used the same way everywhere:**

| Module | What it is | Where |
|---|---|---|
| **Page head** | One line: page name at left, the page's own actions at right. No band, no subtitle. | Every page |
| **Summary line** | One line of real numbers ("2 classes · training 4–6 pm · 2 h 30 free · 14 cards due · Lab report due Thu") | Today, Plan, Progress, Flashcards |
| **Data row** | One row layout for every list: name · context · meter or number · status · action at the far right. Same column widths app-wide. | Topics, subjects, sets, requests, deadlines |
| **Meter** | Mastery bar with its percentage, plus a mark at 95% (mastered) | Every topic and subject row |
| **Timeline** | Day lanes at real times, now line, study blocks, free-gap lengths | Today, Plan |
| **Section** | Heading plus content, separated by space and a hairline, not a box | Everywhere a Panel is now |
| **Action bar** | The page's main buttons, in one place: top right on desktop, bottom of the screen on phones during a quiz or review | Quiz, review, editors |

**The grid:** 12 columns on desktop, 8 on tablet, 4 on phone, with a 4 px spacing step. The same data-row column widths everywhere, so a mastery bar on Today lines up with one on Progress.

**Type:** one family (Archivo, already loaded) with a tight scale, about 1.2× per step. Numbers use tabular figures. Hierarchy comes from size and weight; color is kept for meaning (subject color, crimson for actions).

**Density:** desktop rows about 40 px tall (44 px tap targets on phones). Course cards for subjects; rows and tables for topics, deadlines, sets and progress.

## Navigation

Now: Today · Study · Subjects · Flashcards · Plan · Progress (+ Team).

Kept: **Today · Study · Subjects · Flashcards · Plan · Progress** (+ Team for developers). Study and Subjects do different jobs (decided Dec 10, 2026), so both stay, and the layout makes the difference obvious:

- **Study** is for doing: your enrolled subjects only, as a work list (subject · next topic · mastery · action).
- **Subjects** is for browsing: the whole catalog with search and filters, and Enroll. It doesn't repeat Study's work list.
- The phone bottom bar stays as it is now.

## Page by page

**Today** (the dashboard)
- Summary line: date, today's commitments in words, free time, cards due, next deadline.
- Left, 8 columns: today's timeline (tomorrow folded below).
- Right, 4 columns:
  - **Study next**: topic, subject, activity and minutes, time slot, **Why**, and Start / Not now.
  - **Due**: flashcard sets with cards due today, and deadlines in the next 7 days.
- Full width below: **Needs attention**, one table that replaces the three boxes. Columns: topic · subject · mastery · answered · accuracy · action. Lowest mastery first, unquizzed topics last with "Take quiz". It shows 8 rows, then "All topics" goes to Progress.
- Your-subjects list removed from Today; it lives on Subjects and Progress.

**Plan**
- Keeps the week and month calendar (redesign 1), restyled to the shared grid and type.
- Overlapping commitments drawn side by side, marked "Overlaps".
- Deadlines shown on their day as a thin marker. Study requirements table below the calendar, using data rows.

**Study** (`/study`)
- Your enrolled subjects as **course cards**: banner in the subject's color, name, next topic, quizzed count, mastery bar, and the next action button.

**Subjects** (`/learn`)
- The catalog as **course cards**, in the Harvard catalog style: banner, name, category, topic count, added by, and Enroll or Enrolled. Search and filters stay.
- The cards have one size and the same grid on both pages (1 column on phone, 2 on tablet, 3 to 4 on desktop).
- Request a subject and your requests stay, as a section at the bottom.

**Subject**
- Page head: name, then Enroll / Leave / Edit on the right. Description once, two lines max.
- Course header (kept) with the subject's color, name and actions.
- Topic sidebar (kept) on the left. Main area: the topics in course order, one row each: # · topic · mastery · answered · accuracy · next action.
- Lessons section below. Request a topic in the page head's menu.

**Topic**
- Page head plus the main action. A mastery line chart from the existing history, beside the current mastery and answered/accuracy.
- Notes and Questions as two sections. Previous/next topic at the bottom.

**Quiz, practice and activity** (`/assessment`, `/activity`)
- Focus mode: the nav is hidden, there's a progress line ("4 of 10"), one question, and big answer targets.
- The action bar sits at the bottom on phones.
- Result screen: the mastery before → after, and Back to Today.

**Flashcards**
- Sets table: title · subject · cards · due today · updated. "Review due" at the top, adding up all due cards.
- **Review:** the same focus mode. The card is shown, then flipped; your answer buttons stay as they are now. After each card it shows "Next: in 3 days" (from the existing `due_on`).
- Editor: the same form, laid out on the grid.

**Progress**
- Summary line: topics mastered of total, answered, overall accuracy.
- One table grouped by subject: topic · mastery meter · answered · accuracy · last change.
- Opening a row loads that topic's mastery line. It's fetched only when opened, so it isn't one request per topic.

**Me, Alerts, Team, sign-in, add a subject:** the same modules, no new content. Sign-in drops the footer blurb.

**Footer:** removed inside the app (it repeats the nav); it stays on sign-in.

## What doesn't change

- No API, database, route, BKT, Q-learning, Leitner or scheduler change. No new packages.
- Crimson stays the only action color. Subject colors keep identifying subjects. Light and dark themes both stay.
- Playwright button names stay ("Enroll", "Choose subjects", "Take quiz", "Take the starting quiz", "Add questions", nav "Today").

## How it gets built (9 steps, each one you can review)

| Step | What | You see |
|---|---|---|
| R0 | Critique of the current screens: every first-glance problem named, with screenshots, plus the 5-second test on the old design | A short list with pictures |
| R1 | Pick the look: 3 sketches of Today in different directions, all following this plan; you pick one | A page with 3 options |
| R2 | Foundation: grid, spacing, type scale, the 7 modules, new shell and nav | The shell on every page |
| R3 | Today | The new dashboard |
| R4 | Plan | Calendar with overlaps and deadlines |
| R5 | Subjects, Subject, Topic | Tables and the mastery chart |
| R6 | Quiz, activity, flashcards | Focus mode |
| R7 | Progress, Me, Alerts, Team, sign-in, add a subject | The rest |
| R8 | Checks: unit tests, Playwright, screenshots at phone, tablet and desktop in light and dark, an independent design review, DESIGN.md updated | A before/after set |

Each step is tested on a scratch database, never the real one.

## You decide

1. ~~Cards or tables~~: decided cards (Dec 10, 2026). The course cards, course header and topic sidebar stay.
2. ~~Merge Study into Subjects~~: decided no (Dec 10, 2026). They're different pages, kept apart.
3. **Look:** keep crimson and Archivo and change the layout only, or let R1's three sketches also try a new palette and type? I recommend keeping crimson (your brand rule) and letting the rest be open.
4. **References for the feel:** PySports (given Dec 10, 2026) plus the Harvard catalog style. Add more any time.
5. **Dark first?** PySports is dark. I recommend designing dark first (phones at night and in gyms) and making light match. The app keeps following the phone's setting.

**Risk:** MEDIUM. Every page changes, but no logic or data. Playwright and unit tests guard the workflows.
