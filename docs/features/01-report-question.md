# 01. Report a wrong question

Status: done (built Dec 5, 2026; run card 09 done)

Written and built Dec 5, 2026. This is step 1 of the [feature list](README.md).

It assumes mastery is recalculated as soon as a question is reported.

## How it works

Every answer a student gives is already stored. To remove a question's effect, the app starts again from the topic's starting value (20%) and applies the BKT update to each stored answer in order, skipping reported questions. This is called a replay. Stored answers are never changed, so undo is just another replay.

Both quiz screens use the same results component, so the starting quiz, practice and recommended activities all get the Report button.

## Before building (you)

1. Commit the current work.
2. Stop your dev server. It is running on port 8000, and with `--reload` it would migrate your real database as soon as the new migration file is saved.

## 1. Database

New table `question_reports`:

| Column | Notes |
|---|---|
| `id` | |
| `user_id` | deleted with the user |
| `question_id` | deleted with the question |
| `reason` | `wrong_answer`, `unclear` or `not_in_lesson` |
| `note` | optional, up to 500 characters |
| `created_at` | |

One report per student per question. Model `QuestionReport` in `app/models.py`; migration `migrations/versions/0004_question_reports.py` after `0003_flashcards`, with a downgrade that drops the table.

## 2. Mastery logic

- `services/content.py`: add `reported_ids(user)`. Use it in `question_count` and in `_visible_questions` (`services/assessment.py`), so a reported question is not counted or asked.
- `services/assessment.py`: add `replay_mastery(db, user, topic)`:
  1. Flush first. Our database sessions do not flush on their own.
  2. Read the student's answers for the topic, oldest first, without reported questions.
  3. Run `bkt.trace` from the topic's starting value.
  4. Save the mastery and the answer count.
  5. The starting quiz counts as done only if the student took it and some answers remain.

## 3. API

New:

| Endpoint | Does | Returns |
|---|---|---|
| `POST /questions/{id}/report` (reason, note) | Saves or updates the report, replays | question, topic, mastery, mastered |
| `DELETE /questions/{id}/report` | Removes the report, replays | same |
| `GET /topics/{id}/reported-questions` | The student's reports in a topic | question, text, reason |

A question the student cannot see, or a report that does not exist, returns "not found".

Changed:

- `DELETE /questions/{id}`: replay afterwards. Today mastery stays as it was.
- Progress totals leave out reported questions.
- Mastery history is recalculated from the remaining answers, then cut to the requested length.
- `export-logs`: a `reported` column in `responses.csv` and a new `question_reports.csv`. The note is left out because it may contain names.

## 4. Screens

- `lib/api.ts`: types for the report and its result.
- New `components/ReportQuestion.tsx`: "Report" on each result row opens, in place, the three reasons, a note box, Send and Cancel. After sending: "Reported. You won't be asked this again." with Undo.
- `components/QuestionRunner.tsx`: after a report, show "Mastery is now N% without the reported question." The score stays as it was. Remove the colored side stripes from the results.
- `components/TopicQuestions.tsx`: a "Reported by you" list with Undo, shown only when there is something in it.
- After a report or undo, refresh the topic, subject, overview, progress and recommendation data. The quiz questions are not reloaded, so the results stay on screen.

## 5. Checks

New `tests/test_reports.py`:

- A replay with nothing reported gives the same mastery as before.
- After a report, mastery equals what it would be had the question never been answered.
- Undo restores the exact value.
- A reported question is not asked and not counted.
- Another student is not affected.
- Reporting every answered question reopens the starting quiz; undo closes it again.
- Deleting your own question recalculates mastery.
- Progress totals and history leave the question out.
- A student cannot report another student's private question.

Also the existing migration test, `npx tsc -b` and `npx vitest run`.

Then a browser check on a scratch database and its own port: take a quiz, report, undo, report again, delete an own question, at laptop and phone width.

## 6. After building (you)

[Run card 09](../runbook/09-app-database-0004.md): back up, migrate, try it, commit.

## Cases to know

- Sample topics have 8 questions and a quiz needs 5, so after 4 reports a student cannot quiz that topic.
- A student can report their own questions too. Generated questions will need this later.
- An activity already suggested for the topic stays and uses the remaining questions.
- Past recommendations, rewards and Q-values are not recalculated.
- If a question was deleted earlier in a topic, the first replay also removes its old effect.
- Undo deletes the report, so retracted reports are not kept.
- The roadmap (Phase 6) put `status` and `report_count` on the question instead. That is only needed once the team can hide a question for everyone (after step 3b).

## Risk

MEDIUM: it changes mastery values and adds a table. `alembic downgrade 0003_flashcards` removes the reports, but mastery that was already recalculated stays. To get the old values back, restore the backup.

## Done when

You report a question after a quiz, the topic shows the mastery it would have had without it, and Undo brings back the old number.
