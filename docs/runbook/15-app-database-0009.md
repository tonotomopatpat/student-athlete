# 15 Update the app database (announcements)

## 1. What and why

Adds the `announcements` table (migration `0009_announcements`) for [feature 5](../features/05-announcements-news.md). The team posts short notices (pilot dates, survey reminders, downtime) that every student sees on News and Today, and optionally in Alerts.

Needs [run card 14](14-app-database-0008.md) done first.

## 2. Before you start

> **Already applied on the Mac (Dec 11, 2026).** The dev server started for checks runs with `--reload`, and it migrated `data/sideline.db` to `0009` by itself when the new code was saved, before any backup. The change only added the empty `announcements` table; no existing data changed. On this Mac, do only the backup in step 3 (the copy command, named `sideline-after-0009.db`) and the checks in step 6. The full card is for any other copy of the database (for example the server for the pilot).

- Mac, with the app server **stopped**.
- Do the backup **before** you start the server again. Starting it updates the database on its own.
- Posting needs a team account. You chose to hold `make-team`; the table can be added now and the posting tested later.

## 3. Commands

```bash
cd ~/Desktop/thesis/student-athlete/backend
```

```bash
source .venv/bin/activate
```

```bash
cp data/sideline.db data/sideline-before-0009.db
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

It prints `0009_announcements`.

Then in the app:

1. As a student: **News** (top bar) shows "No announcements yet" and the Arellano links. Each link opens in a new tab.
2. When you have a team account: Team, **Announcements**, post one with "Also send to everyone's Alerts" ticked.
3. As a student: it shows on News, at the top of Today, and once in Alerts.

## 7. If it fails

- Stop the server, put the backup back, then send the error:

```bash
cp data/sideline-before-0009.db data/sideline.db
```

- To remove the table later (this deletes every announcement): `alembic downgrade 0008_content_requests`.

## 8. What to send back

The version number from step 6, and anything that looks wrong in the app.
