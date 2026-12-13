# 16 Update the app database (accounts)

## 1. What and why

Adds the `auth_tokens` table and a `token_version` column on `users` (migration `0010_accounts`) for [feature 16](../features/16-accounts.md): forgot password, change password, download my data and delete account.

Nobody is signed out by this update. Needs [run card 15](15-app-database-0009.md) done first.

## 2. Before you start

- Mac, with the app server **stopped** (nothing on port 8000).
- Do the backup **before** you start the server again. Starting it updates the database on its own.
- Email is optional. Without the `SMTP_` lines in `backend/.env`, the reset link is printed in the server's terminal instead of sent.

## 3. Commands

```bash
cd ~/Desktop/thesis/student-athlete/backend
```

```bash
source .venv/bin/activate
```

```bash
cp data/sideline.db data/sideline-before-0010.db
```

```bash
python -m app.cli migrate
```

Then start the server again:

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

It prints `0010_accounts`.

Then in the app:

1. You are still signed in.
2. Sign out, click **Forgot password?**, and enter your email. The server's terminal prints a line with `reset-password?token=`. Open that link, set a new password, and you land on Today.
3. **Me → Account**: Change password and Download my data work. Don't test Delete account on your real account.

## 7. If it fails

- Stop the server, put the backup back, then send the error:

```bash
cp data/sideline-before-0010.db data/sideline.db
```

- To undo it later: `alembic downgrade 0009_announcements`. This deletes any unused reset links; passwords stay as they are.

## 8. What to send back

The version number from step 6, and whether step 2 worked.
