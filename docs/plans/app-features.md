# App features plan

Written Dec 5, 2026. Seven features, built one at a time in this order. Nothing here is started.

The question generator and its training are not covered here (see [learned-generator.md](learned-generator.md)).

## Status

| Step | Feature | Size | Database change | Status |
|---|---|---|---|---|
| 1 | Report a wrong question | M | yes | [build plan](feature-1-report-question.md) ready |
| 2 | Edit subjects and topics | S | no | not started |
| 3 | Recommender check | M | only if the policy changes | not started |
| 3b | Team role (needed by 4, 5, 6) | S | yes | not started |
| 4 | Request a subject or topic | S | yes | not started |
| 5 | Announcements and news | M | yes | not started |
| 6 | Study guides | M | yes | not started |
| 7 | Study groups | L | yes | not started |

Size: S is small, M is medium, L is large.

The pilot is the last 3 weeks of the thesis schedule (about Feb 8 to 28, 2027), so anything students should use in it must be finished before then.

## How each feature goes

1. You pick it and answer its question under "You decide".
2. If it changes the database, stop your dev server first. A server running with `--reload` migrates your real database as soon as a new migration file is saved.
3. The agent writes the code and small tests, then checks it on a scratch database.
4. You back up and migrate your database (run card), try the feature, and commit.

Before step 1: commit the current work. Your database is already at `0003_flashcards`, so card 08 is done.

---

## 1. Report a wrong question

**Goal:** a bad question stops counting against the student.

**Today:** there is no report button. Deleting your own question also deletes its answers, but mastery is not recalculated. This feature fixes that too.

**What the student gets**
- "Report" on each question in the quiz results: wrong answer, unclear, or not in my lesson, plus an optional note.
- The question is hidden for that student only.
- The topic's mastery is recalculated from the stored answers without it. BKT always gives the same output for the same answers, so the result is exact.
- Undo brings the question back and recalculates again.

**Work**
- New table `question_reports`: student, question, reason, note, date. One per student per question. The roadmap (Phase 6) put `status` and `report_count` on the question instead; that is only needed once the team can hide a question for everyone.
- `POST` and `DELETE /questions/{id}/report`.
- One `replay_mastery` function, used by report, undo and delete.
- Hidden questions are left out of quizzes, question counts, progress totals and mastery history.
- Stored answers are never edited. `export-logs` gets a `reported` column.
- Restyle the result rows while there: they still use colored side stripes.

**Side effects**
- A topic that drops below 5 questions cannot be quizzed until more are added.
- If no answers remain, the starting quiz opens again.
- Past recommendations and Q-values are not recalculated.

**Tests:** mastery after a report equals mastery had the question never been answered; undo restores it; one student's report does not affect another.

**You decide:** a student could report every question they got wrong to raise their mastery.
- Recalculate right away (recommended). Reports are logged, so you can check the pilot data for this.
- Hide right away but recalculate only after a team member agrees. This needs step 3b first.

**Done when:** you report a question and the topic shows the mastery it would have had without it.

**Risk:** MEDIUM (changes mastery values, new table).

## 2. Edit subjects and topics

**Today:** you can create and delete your own subjects and topics, and change a subject's category. You cannot rename or reorder.

**What the student gets:** for their own subjects, edit the name, description and category; rename topics; move topics up and down. Premade subjects stay read-only.

**Work**
- `PATCH /subjects/{id}` also accepts name and description, with the same duplicate-name rule as creating.
- `PATCH /topics/{id}` to rename. Lesson sections that were sorted automatically are sorted again, as when adding a topic.
- `PUT /subjects/{id}/topics/order` with the full list of topic ids.
- Course page: "Edit" next to the title, rename and up/down buttons on each topic row (buttons rather than dragging, so it works on phones).

Mastery and history stay with a renamed topic.

If the team should later rename premade topics, `seed-samples` must change first: it finds topics by name, so it would create the old one again.

**Tests:** another student gets "not found"; duplicate names are rejected; the new order must list every topic once.

**Done when:** a rename and a reorder survive a page reload and mastery is unchanged.

**Risk:** LOW.

## 3. Recommender check

**Where it stands:** BKT and Q-learning both work in the app and drive "Study next". What is not shown is that Q-learning beats a simple rule. Saved simulation results, training environment, topics learned per study hour:

| Policy | Result |
|---|---|
| Simple mastery rule | 0.287 |
| Q-learning, still learning | 0.267 |
| Fixed order | 0.254 |
| Random | 0.245 |
| Q-learning, frozen after pretraining | 0.211 |

These are simulated students, not real ones.

**Part A: does it behave?** Add tests for anything not already covered:
- Only enrolled, unmastered topics with a finished starting quiz are recommended.
- The activity fits the free time.
- Reading is recommended only when there is something to read.
- Skipping is penalized.
- The reason shown matches what was chosen.

**Part B: is it better?** The agent writes it, you run it (run card). This is Phase 8 of the [roadmap](improvement-roadmap.md).
- Fix the rules before tuning: tune only on development environments; score on held-out ones, including simulated students who learn at their own speeds; main measure is topics mastered per study hour; compare with the rule on the same random seeds; report every variant tried.
- An `experiment` command that tries: reward per minute, discount 0, 0.5 and 0.8, learning rate, exploration, starting values on and off, attempt count in the state, pretraining size.
- Two suspected causes to test: the reward ignores how many minutes an activity takes, and the state does not know how much a topic has been practiced.
- Make the simulator more realistic (skipped activities, uneven free time, forgetting).
- If a variant wins: record a policy version with each recommendation, and add a reset-and-retrain command.

**If nothing beats the rule:** the thesis claims an adaptive layer with the rule as the safe baseline. Raise this with your adviser early.

**You decide:** nothing before starting.

**Done when:** you have a results table from your own run and a decision on which policy ships. The policy is then frozen for the pilot.

**Risk:** LOW while testing, MEDIUM if the policy changes.

## 3b. Team role

**Why:** someone has to read requests and write news and guides. Today every account is the same.

**Work**
- `users.is_team` (yes or no).
- Set only from the terminal: `python -m app.cli make-team <email>`, which you run. No screen grants it.
- Team endpoints reject other accounts. A "Team" page appears only for team accounts.
- First thing on that page: the question reports from step 1.

**You decide:** which accounts become team accounts.

**Tests:** a normal student is refused on every team endpoint.

**Risk:** HIGH (permissions and database change; the migration comes with a way to undo it).

## 4. Request a subject or topic

**What the student gets**
- "Request a subject" on Subjects, "Request a topic" on a premade course page.
- A list of their requests with a status: open, planned, added, declined.
- An alert when the status changes (existing notifications).

Students can still create their own subject right away. Requests are for premade ones.

**What the team gets:** the list of requests, a status and a short note for each. Content is still added with the existing `import-questions` command.

**Work:** table `content_requests`; endpoints to create and list your own, and for the team to list and update. At most 10 open requests per student.

**Done when:** a student requests, the team marks it added, the student gets an alert.

**Risk:** MEDIUM.

## 5. Announcements and news

**Recommended:** the team posts them in the app, with an optional link to the original page. Your todo mentions pulling Arellano news from the university's websites. I would not scrape them: it breaks when a site changes and needs the school's permission. I have not checked whether the site offers a news feed.

**What the student gets:** the latest 3 on Today and a News page with the rest. Three kinds: app, school, sports.

**Work:** table `announcements` (title, body, kind, link, publish date, optional end date, author). Everyone reads; only the team creates, edits and deletes. Links must start with `http` or `https`.

**You decide:** team-posted (recommended), or fetched from a feed if the school has one and agrees.

**Done when:** a team post shows on a student's Today and disappears after its end date.

**Risk:** MEDIUM.

## 6. Study guides

**Recommended:** short guides written by the team, one per topic of a premade subject. They are not generated: our model only writes questions, and AI APIs are not allowed. Students' own uploads and notes keep working as private material.

**Why it matters:** "Review material" and "Revisit" are recommended only when a topic has something to read. Uploads are private, so premade subjects have no shared reading today. A guide fills that gap.

**Work**
- Table `study_guides` (topic, title, text, author, last update).
- Guide shown on the topic page and in the review activity; only the team can edit.
- The recommender counts a guide as material.

**Not code:** someone has to write the guides and someone else check them. Start with the subjects used in the pilot.

**You decide:** which subjects get guides first.

**Done when:** a student with no uploads gets a "Review material" recommendation that opens the guide.

**Risk:** MEDIUM (changes what gets recommended).

## 7. Study groups

**Recommended:** last, and only if the needs-assessment survey shows students want it.

**Smallest version:** create a group, join with a code, see members' names, leave; the owner can remove members; share a flashcard set that others can read and copy.

**Left out on purpose:** chat, file sharing, leaderboards and seeing each other's mastery. Each needs moderation or privacy rules.

**Before building:** the pilot's ethics approval must cover students seeing each other's names and shared sets.

**Work:** tables for groups, members and shared sets. Flashcard sets are private today, so their access checks change.

**You decide:** build it or leave it as future work.

**Done when:** two accounts join a group and one copies the other's set.

**Risk:** HIGH (privacy).

---

## Not in this plan

Changing or resetting a password, deleting or exporting an account, and offline use.
