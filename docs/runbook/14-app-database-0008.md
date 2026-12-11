# 14 Update the app database (subject and topic requests)

## 1. What and why

Adds the `content_requests` and `content_request_votes` tables (migration `0008_content_requests`) for [feature 4](../features/04-request-subject-topic.md). Students can ask for a premade subject or topic; the team sees one row per request with how many students asked, most asked first.

Needs [run card 13](13-app-database-0007.md) (team role) done first.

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
cp data/sideline.db data/sideline-before-0008.db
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

It prints `0008_content_requests`.

Then in the app:

1. As a student: Subjects, **Request a subject**, type a name, send. It appears under **My requests** at the bottom of Subjects.
2. As a team account: Team, **Requests**. The request is listed with "1 student". Set it to Added with a note, and Save.
3. As the student again: Alerts has "… was added", and My requests shows Added with the note.

## 7. If it fails

- Stop the server, put the backup back, then send the error:

```bash
cp data/sideline-before-0008.db data/sideline.db
```

- To remove the tables later (this deletes every request): `alembic downgrade 0007_team_role`.

## 8. What to send back

The version number from step 6, and anything that looks wrong in the app.
