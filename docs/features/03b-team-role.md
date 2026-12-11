# 03b. Team role

Status: built Dec 10, 2026. [Run card 13](../runbook/13-app-database-0007.md): migration `0007_team_role` run Dec 10, 2026 (backup `data/sideline-before-0007.db`); `make-team` for the developers still to do.

Step 3b of the [feature list](README.md). Needed by 4, 5 and 6. Size S; database change: yes.

**Why:** someone has to read reports and requests, and write news and guides. Today every account is the same: a student.

## Decided (Dec 10, 2026)

- **The team is the developers.** Only developer accounts get the team role.
- **Counts, not people.** Team screens show how many students reported or requested something, never who. With hundreds of students, one row per student would be unreadable, and students' activity stays private.
- **Reports are view-only** in this step. Fixing a question is done with the existing tools (edit or `import-questions`).

## Before building (you)

1. Commit the current work.
2. Stop your dev server. With `--reload` it migrates your real database as soon as the migration file is saved.

## 1. Database

- `users.is_team`: yes or no, "no" for everyone at first.
- Migration `0007_team_role` after `0006_flashcard_reviews`, with a downgrade that drops the column.

## 2. Granting it (terminal only)

```bash
python -m app.cli make-team developer@email.com
python -m app.cli make-team developer@email.com --remove
```

No screen and no endpoint can grant it, so a student can't make themselves team, even by tampering with the app. An unknown email prints an error and changes nothing.

## 3. Backend

- `api/deps.py`: `TeamUser`, which is `CurrentUser` plus a check; anyone else gets 403 `team_only`. Every team endpoint uses it.
- All team endpoints live under `/api/team/…` in a new `api/team.py`, so they are easy to review in one place.
- `GET /api/me` adds `is_team`, so the app knows whether to show the Team page.
- `GET /api/team/reports`: reported questions, **one row per question**, highest count first:

| Field | Notes |
|---|---|
| question text, topic, subject | |
| `report_count` | how many students reported it |
| count per reason | wrong answer / unclear / not in lesson |
| notes | the note text only, without who wrote it |
| last reported | date |

## 4. Screens

- A **Team** item in the menu, shown only when `is_team` is true. The `/team` route sends anyone else back to Today. This is only for convenience; the real protection is the backend check in step 3.
- The Team page has tabs, one per job. This step adds **Reports**; features 4, 5 and 6 add Requests, News and Guides.
- Reports: a list ranked by count, each row showing the question, its topic and subject, the count, the reasons, and the notes on expand.

## 5. Checks

- A student gets 403 on every `/api/team/…` endpoint (the test loops over all of them, so later team endpoints are covered automatically).
- A team account sees reports grouped per question, with the right counts and no user names or emails.
- `make-team` grants and `--remove` takes away; an unknown email changes nothing.
- The migration test (up, down, up), `npx tsc -b`, `npx vitest run`, and the end-to-end tests.
- A browser check on a scratch database: a student doesn't see Team; a team account does.

## 6. After building (you)

Run card 13: back up, migrate to `0007`, run `make-team` for each developer, sign in and open Team.

**Risk:** HIGH (permissions and a database change). The tests focus on refusals, and the migration can be undone.

## As built (Dec 10, 2026)

- Only **premade** questions appear on the Team page. A student's own questions are private, so they stay hidden even when reported; the team can only fix premade content anyway.
- The Team page has one section, Reported questions. Tabs come with feature 4, when there is a second job.
- The 403 test reads every `/api/team/…` endpoint from the app's OpenAPI list, so endpoints added by features 4 to 6 are checked automatically. A guard test fails if that list is ever empty.
- Files: `app/api/team.py`, `app/services/team.py`, `TeamUser` in `app/api/deps.py`, `make-team` in `app/cli.py`, migration `0007_team_role.py`, `tests/test_team.py`; `frontend/src/pages/TeamPage.tsx`, the Team item in `components/navigation.ts`.
