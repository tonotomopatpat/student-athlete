# 08. Update the app database (categories and flashcards)

## 1. What and why

Adds a `category` column to subjects and two flashcard tables (migration `0003_flashcards`). The app needs this before the new Subjects filter and Flashcards tab work.

## 2. Before you start

- Mac, in `backend/`, with the app server **stopped** (Ctrl+C).
- This changes your real database, so make the backup first.

## 3. Commands

```bash
cd ~/Desktop/thesis/student-athlete/backend
```

```bash
source .venv/bin/activate
```

```bash
cp data/sideline.db data/sideline-before-0003.db
```

```bash
python -m app.cli migrate
```

```bash
python -m app.cli seed-samples
```

The last one gives the two sample subjects their category. It does not add anything twice.

## 4. How long

A few seconds.

## 5. What you should see

```
Database schema is up to date.
Sample content: 0 subjects, 0 topics, 0 questions added (48 already present).
```

## 6. How to check it worked

```bash
sqlite3 data/sideline.db "select version_num from alembic_version"
```

It prints `0003_flashcards`.

## 7. If it fails

- Put the backup back, then send the error:

```bash
cp data/sideline-before-0003.db data/sideline.db
```

- To undo the change later (this deletes flashcard sets and categories): `alembic downgrade 0002_ingestion`.

## 8. What to send back

The output of the last two commands, only if something looks different.
