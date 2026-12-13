# 16. Accounts: forgot password, change password, delete account, download my data

Status: approved and built Dec 11, 2026 (Gmail app password for email; no email verification). Run card 16 applies the database change.

This is roadmap Phase 9, trimmed for the pilot. Size M; database change: yes (migration `0010`, run card 16). Risk: HIGH, because it touches sign-in.

## Why

Once 20 to 40 real students use the app, some will forget their password. Today the only fix is a developer editing the database by hand. Students should also be able to change their password, delete their account, and download their own data (Data Privacy Act, RA 10173: access and erasure).

## What students see

- **Sign-in page:** a "Forgot password?" link. It asks for an email and always answers "If that email has an account, we sent a link", so nobody can use it to check who has an account.
- **The email:** one link, valid for 30 minutes, usable once. It opens a "Set a new password" page.
- **After a reset:** every other signed-in device is signed out.
- **Me → Account:**
  - **Change password:** current password, new password.
  - **Download my data:** one JSON file with your profile, schedule, subjects you made, notes list, answers, mastery, flashcards and alerts. Uploaded files are listed by name, not included.
  - **Delete account:** type your email to confirm. Removes your account and everything that belongs to it, including uploaded files on disk. Cannot be undone.

## How it works

- **New table `auth_tokens`:** user, purpose (`reset`), SHA-256 hash of the token (the token itself is never stored), expiry, used time.
- **New column `users.token_version`:** put inside the sign-in cookie. A reset or password change adds 1, so older cookies stop working.
- **Endpoints:**
  - `POST /api/auth/forgot`
  - `POST /api/auth/reset`
  - `POST /api/auth/change-password`
  - `GET /api/me/export`
  - `DELETE /api/me`
- **Rate limit:** the login limiter is reused for forgot, reset and change-password.
- **Email:** sent with Python's built-in `smtplib`, so there is no new library. New settings go in `.env.example`: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` and `APP_URL`. If `SMTP_HOST` is empty (on your Mac), the link is printed in the server log instead of sent.
- **Delete:** every table already removes a user's rows when the user is deleted (checked: all 18 links to `users` cascade, and announcements keep their text with no author). Students' own subjects are private, so deleting them affects nobody else. Uploaded files are removed from disk too.

## Tests (toy data)

- Expired token, reused token, wrong token, and unknown email (same answer as a real one).
- An old cookie is rejected after a reset or password change.
- Change password with the wrong current password fails.
- The rate limit kicks in.
- Delete removes the user's rows and files, and leaves other users and premade subjects alone.
- Export contains only the signed-in user's data.

## Build steps

1. Migration `0010` and models, plus run card 16 (back up, then migrate).
2. Backend: tokens, endpoints, email sender, tests.
3. Frontend: Forgot password, Set new password, and the Me → Account section.
4. Checks: tests, Playwright, a browser check on a scratch database with the link read from the log.

## Not included

- **Email verification:** left out. It adds a banner and a second email type but doesn't help the pilot. A student who types a wrong email simply can't reset, which is the same as today.
- **Forced password rules:** the current minimum length stays.

## Decisions

1. **Email provider.**
   - **Recommended:** a Gmail account for the group, with a Google "app password" (free, about 500 emails a day).
   - **Alternative:** Brevo's free plan (300 a day).
   - You create the account and put the password in `.env`; I never see it.
2. **Leave out email verification** (recommended: yes).

## As built

- **Backend:** `auth_tokens` table and `users.token_version` (migration `0010_accounts`); `app/core/mailer.py` (smtplib; logs the email when `SMTP_HOST` is empty); `app/services/accounts.py` (reset links, export, delete); endpoints in `app/api/auth.py`:
  - `POST /api/auth/forgot` (always 202 with the same message; 5 per hour per email and IP),
  - `POST /api/auth/reset` (signs in; 20 tries per hour per IP),
  - `POST /api/auth/change-password`,
  - `GET /api/auth/me/export` (a JSON attachment; push-subscription keys left out),
  - `POST /api/auth/delete-account`.
- **Frontend:** "Forgot password?" on sign-in, `/forgot-password`, `/reset-password`, and Change password, Download my data and Delete account under Me → Account.
- **Tests:** `backend/tests/test_accounts.py` (8).

**Changed from the plan:**
- The endpoints live under `/api/auth` with the other sign-in routes, not `/api/me`.
- Delete account asks for the **password** instead of typing the email. It's the usual check for an action that can't be undone, and it stops anyone using a phone left signed in.
- A newer reset link cancels older unused ones.
