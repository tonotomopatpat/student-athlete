# 09. Update the app database (question reports)

## 1. What and why

Adds the `question_reports` table (migration `0004_question_reports`). The Report button on quiz results needs it.

## 2. Before you start

- Mac, with the app server **stopped**.
- Do the backup **before** you start the server again. Starting it updates the database on its own.

## 3. Commands

```bash
cd ~/Desktop/thesis/student-athlete/backend
```

```bash
source .venv/bin/activate
```

```bash
cp data/sideline.db data/sideline-before-0004.db
```

```bash
python -m app.cli migrate
```

Then start the server again, in its tmux pane:

```bash
uvicorn app.main:app --reload --port 8000
```

## 4. How long

A few seconds.

## 5. What you should see

```
Database schema is up to date.
```

## 6. How to check it worked

```bash
sqlite3 data/sideline.db "select version_num from alembic_version"
```

It prints `0004_question_reports`.

Then in the app: take a quiz, press **Report** on one result, pick a reason and send it. The topic page lists it under "Reported by you". **Undo** brings it back and the old mastery with it.

Mastery can look unchanged after a report: one early answer often moves it by less than 1 point.

## 7. If it fails

- Stop the server, put the backup back, then send the error:

```bash
cp data/sideline-before-0004.db data/sideline.db
```

- To remove the table later (this deletes all reports, and mastery already recalculated stays): `alembic downgrade 0003_flashcards`.

## 8. What to send back

The version number from step 6, and anything that looks wrong in the app.
