# 13 Update the app database (team role)

## 1. What and why

Adds the `users.is_team` column (migration `0007_team_role`) for [feature 3b](../features/03b-team-role.md). Every existing account stays a student. Developer accounts are then made team with `make-team`, which unlocks the Team page (reported questions, grouped per question, no student names). Features 4, 5 and 6 build on it.

## 2. Before you start

- Mac, with the app server **stopped**.
- Do the backup **before** you start the server again. Starting it updates the database on its own.
- Each developer needs an account in the app first (register normally). `make-team` only changes an existing account.

## 3. Commands

```bash
cd ~/Desktop/thesis/student-athlete/backend
```

```bash
source .venv/bin/activate
```

```bash
cp data/sideline.db data/sideline-before-0007.db
```

```bash
python -m app.cli migrate
```

Then, once for each developer, with their account's email:

```bash
python -m app.cli make-team developer@email.com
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
developer@email.com is now on the team.
Team accounts (1): developer@email.com
```

The last line lists every team account so far. An email with no account prints "No account with the email …" and changes nothing.

## 6. How to check it worked

```bash
sqlite3 data/sideline.db "select version_num from alembic_version"
```

It prints `0007_team_role`.

Then in the app: sign in (or reload) as a developer. **Team** appears in the menu, and the Team page lists reported questions, most reported first. Signed in as a student, there's no Team link, and typing `/team` goes back to Today.

## 7. If it fails

- Stop the server, put the backup back, then send the error:

```bash
cp data/sideline-before-0007.db data/sideline.db
```

- To take the role away from one account: `python -m app.cli make-team developer@email.com --remove`.
- To remove the column later (every account becomes a student again): `alembic downgrade 0006_flashcard_reviews`.

## 8. What to send back

The version number from step 6, how many team accounts the last line listed, and anything that looks wrong in the app. No need to send the emails.
