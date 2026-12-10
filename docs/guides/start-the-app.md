# How to start the app (Mac)

This starts the app itself (backend + frontend) so you can open it in your browser and use it. It does **not** touch the transformer or any training. That lives in `docs/runbook/`.

The app has two parts, and both must be running at the same time:

| Part | What it is | Runs at |
| --- | --- | --- |
| Backend | FastAPI (Python). Database, accounts, BKT, Q-learning, scheduling. | http://127.0.0.1:8000 |
| Frontend | React + Vite (TypeScript). The screens you see. | http://localhost:5173 |

You open the **frontend** address in the browser. The frontend passes every `/api/...` request to the backend for you (set in `frontend/vite.config.ts`), so you never open port 8000 yourself, except for the API docs.

By default the database is a single SQLite file, `backend/data/sideline.db`. You don't need MySQL or Docker to see the app.

---

## Part 1: One-time setup

Do this once per machine. If you already did it, skip to Part 2.

### 1.1 Check you have the tools

Open Terminal and run each line:

```bash
uv --version
```

```bash
node --version
```

```bash
npm --version
```

You need:

- **uv** (a Python installer; you already have it from Homebrew). It provides Python **3.12**, which the backend and CI use.
- Node **24 or newer** (prints `v24...` or higher)
- npm (comes with Node)

If one is missing, install it with Homebrew (`brew install uv` or `brew install node`), then open a new Terminal window and check again.

> Your Mac's plain `python3` is a newer version (3.15). Don't use it for the app; some libraries may not support it yet. The steps below always go through the app's own `.venv`, which is Python 3.12.

### 1.2 Set up the backend

Go to the backend folder:

```bash
cd ~/Desktop/thesis/student-athlete/backend
```

Create the Python environment for the app (folder `.venv`). Only once. **On your Mac it already exists** (check with `ls .venv`), so skip this line there. On a new machine:

```bash
uv venv --python 3.12 --seed .venv
```

(`--seed` adds `pip` inside the environment, which the next steps use.)

Turn it on. You must do this **every time** you open a new Terminal for the backend:

```bash
source .venv/bin/activate
```

Your prompt now starts with `(.venv)`. That's how you know it's on.

Install the backend libraries:

```bash
pip install -r requirements-dev.txt
```

This takes 1 to 3 minutes. It installs the app libraries plus pytest and ruff. It does **not** install PyTorch; the app doesn't need it.

> `.venv` is the **app** environment. `.venv-train` (on the ASUS) is the **training** environment. Don't mix them.

### 1.3 Create the settings file `backend/.env`

Check whether it already exists:

```bash
ls .env
```

- If it prints `.env`, it exists. Leave it.
- If it says `No such file or directory`, copy the example:

```bash
cp .env.example .env
```

Then open `backend/.env` and replace the `SECRET_KEY` value with any long random string. You can make one with:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Paste the output after `SECRET_KEY=`. The app refuses to start without it, or with the placeholder from `.env.example`. Never commit `.env` (it's already git-ignored).

What the settings mean:

| Setting | Default | Meaning |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./data/sideline.db` | Where the data lives. SQLite file, path relative to `backend/`. |
| `SECRET_KEY` | none (required) | Signs login sessions and pseudonymizes exported logs. At least 32 random characters; the app will not start without one. Keep it the same for the whole pilot. |
| `TIMEZONE` | `Asia/Manila` | Used for the schedule and reminders. |
| `COOKIE_SECURE` | `false` | Keep `false` on your Mac (plain `http`). `true` only on a real server with `https`. |
| `UPLOAD_DIR` | `./data/uploads` | Where uploaded lesson files are saved. |
| `SCHEDULER_ENABLED` | `true` | Background reminder jobs. |
| `AUTO_MIGRATE` | `true` | Updates the database tables automatically when the backend starts. |
| `VAPID_*` | empty | Push notifications. Optional, see Part 6. |

### 1.4 Create the database and load sample content

Still in `backend/` with `(.venv)` on:

```bash
python -m app.cli seed-samples
```

You should see something like:

```
Sample content: 2 subjects, 6 topics, 48 questions added (0 already present).
```

This creates the tables (if needed) and adds 2 sample subjects with questions, so the app isn't empty. These samples are placeholders. Running it again is safe: it skips what's already there.

### 1.5 Set up the frontend

Open a **second** Terminal window (or tab) and run:

```bash
cd ~/Desktop/thesis/student-athlete/frontend
```

```bash
npm install
```

This takes 1 to 2 minutes and creates `frontend/node_modules/`. Only needed once, and again whenever `package.json` changes (for example after a `git pull` that touched it).

Setup is done.

---

## Part 2: Start the app (every time)

You need **two Terminal windows open at the same time**. Leave both running while you use the app.

### Terminal 1: backend

```bash
cd ~/Desktop/thesis/student-athlete/backend
```

```bash
source .venv/bin/activate
```

```bash
uvicorn app.main:app --reload --port 8000
```

Wait until you see:

```
INFO:     Application startup complete.
INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
```

`--reload` restarts the backend automatically when a Python file changes.

Quick check (optional): open http://127.0.0.1:8000/api/health in the browser. It should show `{"status":"ok"}`.

### Terminal 2: frontend

```bash
cd ~/Desktop/thesis/student-athlete/frontend
```

```bash
npm run dev
```

Wait until you see:

```
  VITE v8.x  ready in ... ms

  ➜  Local:   http://localhost:5173/
```

The page refreshes by itself when a frontend file changes.

### Open it

Go to **http://localhost:5173** in Chrome or Safari.

---

## Part 3: First time in the app

1. You land on **Sign in**. Click the link to **Create account**.
2. Fill in your full name, an email (any email works locally, nothing is sent), sport (optional) and a password of **at least 8 characters**.
3. You're taken to **Today**.

The main sections (left sidebar on a laptop, bottom bar on a phone-sized window):

| Section | What to try |
| --- | --- |
| **Today** | Today's study blocks and what the app recommends next. |
| **Learn** | Subjects and topics. A new account has none of its own yet ("Nothing enrolled yet"). The 2 sample subjects are listed below that: click **Enroll** on one, then open a topic and answer questions. |
| **Plan** | Add your classes and training sessions. The app schedules study around them. You can also upload a syllabus to get proposed topics. |
| **Progress** | Mastery per topic (BKT), updated as you answer questions. |
| **Me** | Your profile and settings. |
| **Alerts** | Reminders and notifications. |

A good first test: in **Learn**, enroll in a sample subject. Add a class and a training session in **Plan**. Answer a few questions in **Learn**, then check **Progress** and **Today**.

Your account and answers are saved in `backend/data/sideline.db`, so they're still there next time.

---

## Part 4: Stop the app

In **each** Terminal window, press **Ctrl + C**. Then you can close the windows.

To start again later, repeat Part 2 only.

---

## Part 5: Useful extras

### API docs

With the backend running, open http://127.0.0.1:8000/api/docs. It lists every backend endpoint and lets you try them.

### Start over with an empty database

Stop the backend first (Ctrl + C), then in `backend/`:

```bash
rm data/sideline.db
```

```bash
python -m app.cli seed-samples
```

This deletes **all** local accounts and answers on your Mac. It doesn't affect anyone else.

### Open the app on your phone (same Wi-Fi)

Start the frontend with `--host` instead:

```bash
npm run dev -- --host
```

Vite prints a `Network:` address such as `http://192.168.1.23:5173/`. Open that on your phone. The backend command stays the same. If it doesn't load, allow incoming connections for Node when macOS asks.

### Run it as one server (like production)

This builds the frontend into files that the backend serves itself, all at http://127.0.0.1:8000. Use it to check the real build, not for everyday work (no auto-refresh).

In `frontend/`:

```bash
npm run build
```

Then start only the backend (Terminal 1 steps) and open http://127.0.0.1:8000. To go back to the normal two-server setup, just use http://localhost:5173 again; the build doesn't get in the way.

---

## Part 6: Optional: push notifications

Reminders show inside the app (**Alerts**) without this. Browser push notifications need a key pair. In `backend/` with `(.venv)` on:

```bash
python -m app.cli gen-vapid --write
```

This writes the keys into `backend/.env`. Restart the backend after.

---

## Part 7: Optional: use MySQL instead of SQLite

Production uses MySQL. You only need this to test MySQL-specific behaviour. It needs Docker Desktop running.

From the repo folder (`~/Desktop/thesis/student-athlete`):

```bash
docker compose -f compose.dev.yml up -d
```

Then in `backend/.env`, set:

```
DATABASE_URL=mysql+pymysql://sideline:sideline-dev@127.0.0.1:3306/sideline?charset=utf8mb4
```

Load the samples again (`python -m app.cli seed-samples`) and start the backend as usual. To stop MySQL:

```bash
docker compose -f compose.dev.yml down
```

To switch back to SQLite, put the `DATABASE_URL` line back to `sqlite:///./data/sideline.db`.

---

## Part 8: If something goes wrong

| What you see | Cause | Fix |
| --- | --- | --- |
| `command not found: uvicorn` or `No module named fastapi` | The `.venv` isn't on. | `cd` into `backend/` and run `source .venv/bin/activate`. If it still fails, run `pip install -r requirements-dev.txt`. |
| `source: no such file or directory: .venv/bin/activate` | Environment not created, or you're in the wrong folder. | Make sure you're in `backend/` (`pwd`), then do step 1.2. |
| `Address already in use` (port 8000 or 5173) | A previous run is still going. | Find the old Terminal and press Ctrl + C. Or run `lsof -ti :8000 \| xargs kill` (use `5173` for the frontend). |
| The page loads but sign-in or sign-up says "Something went wrong" | The backend isn't running, or crashed. | Look at Terminal 1. Start it again, or read the last error lines there. |
| `sh: vite: command not found` | Frontend libraries not installed. | Run `npm install` in `frontend/`. |
| Blank white page | A frontend error. | In the browser, right-click → Inspect → Console, and read the red error. |
| Sign-in works but you're logged out right away | `COOKIE_SECURE=true` on plain `http`. | Set `COOKIE_SECURE=false` in `backend/.env` and restart the backend. |
| Errors about the database or migrations after a `git pull` | The table structure changed. | Restart the backend (it migrates on start), or run `python -m app.cli migrate`. If it still fails, use "Start over with an empty database". |
| Learn says "Nothing enrolled yet" | Normal for a new account. | Click **Enroll** on a sample subject below it. |
| Learn shows no subjects at all, not even to enroll in | Samples not loaded. | Run `python -m app.cli seed-samples`. |

---

## Short version (once setup is done)

Terminal 1:

```bash
cd ~/Desktop/thesis/student-athlete/backend && source .venv/bin/activate && uvicorn app.main:app --reload --port 8000
```

Terminal 2:

```bash
cd ~/Desktop/thesis/student-athlete/frontend && npm run dev
```

Open http://localhost:5173. Stop both with Ctrl + C.
