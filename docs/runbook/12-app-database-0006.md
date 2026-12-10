# 12 Update the app database (flashcard review schedule)

## 1. What and why

Adds the `flashcard_reviews` table (migration `0006_flashcard_reviews`) for [feature 9](../features/09-flashcard-review-schedule.md). It stores each student's Leitner box and next review day per flashcard. Flashcards still do not change mastery.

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
cp data/sideline.db data/sideline-before-0006.db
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

It prints `0006_flashcard_reviews`.

Then in the app: the Flashcards page shows "N due today" on each set (every card is due at first). Open a set, study "Due today", and mark a few cards. Afterwards the set shows fewer due cards, and "Due today" says when the next ones come back.

## 7. If it fails

- Stop the server, put the backup back, then send the error:

```bash
cp data/sideline-before-0006.db data/sideline.db
```

- To remove the table later (this deletes every card's schedule; the cards stay): `alembic downgrade 0005_recommendation_policy`.

## 8. What to send back

The version number from step 6, and anything that looks wrong in the app.
