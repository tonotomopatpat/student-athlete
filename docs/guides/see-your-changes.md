# How to see code changes in the running app

After the code changes (an edit by you or the group, or a `git pull`), you may need to rebuild or restart something before the change shows in the browser. What you need depends on **how you started the app** and **what kind of file changed**.

For first-time setup and starting the app, see [start-the-app.md](start-the-app.md).

---

## Step 1: Which way are you running the app?

Look at the address in your browser.

| Address | How it was started | Mode |
| --- | --- | --- |
| `http://localhost:5173` | `uvicorn ...` in one Terminal **and** `npm run dev` in another | **A: Dev mode (two servers)** |
| `http://127.0.0.1:8000`, `:8080` or another port, with **no** `npm run dev` running | `uvicorn ...` only. The backend serves the **built** frontend from `frontend/dist/`. | **B: Single server (built frontend)** |

To check from Terminal which servers are running and on which ports:

```bash
lsof -nP -iTCP -sTCP:LISTEN | grep -E 'python|node'
```

- A `python` line means a backend is running (uvicorn). The port is after the colon, for example `127.0.0.1:8080`.
- A `node` line on `5173` means the dev frontend (`npm run dev`) is running.

---

## Step 2: Which files changed?

```bash
git status --short
```

(Or, after a `git pull`, look at the list of files it printed.)

- Paths starting with `frontend/` are **frontend** changes (screens, styles).
- Paths starting with `backend/` are **backend** changes (API, database, logic).
- `backend/.env` is the **settings** file.
- `frontend/package.json` and `backend/requirements*.txt` are **library list** changes.

---

## Step 3: Do what the table says

| What changed | Mode A: Dev mode (5173) | Mode B: Single server (8000/8080) |
| --- | --- | --- |
| Frontend files (`frontend/src/...`, `frontend/index.html`, `frontend/public/...`) | Nothing. The page updates by itself in a second or two. | **Rebuild the frontend** (3.1), then reload the page. |
| Backend Python files (`backend/app/...`) | Nothing, if uvicorn was started with `--reload`. Otherwise restart it (3.2). | Same as Mode A. |
| `backend/.env` (settings) | **Restart the backend** (3.2). `--reload` does not pick up `.env` changes. | Same as Mode A. |
| New database migration (`backend/migrations/versions/...`) | **Restart the backend** (3.2). It applies migrations on start. | Same as Mode A. |
| `frontend/package.json` (frontend libraries) | Stop `npm run dev`, run `npm install`, start it again (3.3). | Run `npm install`, then rebuild (3.1). |
| `backend/requirements*.txt` (backend libraries) | Install them, then restart the backend (3.4). | Same as Mode A. |

If you're not sure, doing **3.1 and 3.2 together** always works.

### 3.1 Rebuild the frontend (Mode B only)

The single-server mode shows a **copy** of the frontend in `frontend/dist/`. That copy only updates when you build it again. The backend does **not** need to restart for this; it reads the new files straight away.

Open a Terminal (not the one running uvicorn) and run:

```bash
cd ~/Desktop/thesis/student-athlete/frontend
```

```bash
npm run build
```

It takes about 10 to 30 seconds. It's done when you see lines ending with something like:

```
dist/index.html          ...
dist/assets/index-....css ...
dist/assets/index-....js  ...
✓ built in ...
```

Then reload the page in the browser (see "Reloading the page" below).

If the build fails with a red TypeScript error, the change has a mistake in it. Copy the error and send it to whoever made the change. The old copy in `dist/` keeps working until a build succeeds.

### 3.2 Restart the backend

1. Go to the Terminal window where uvicorn is running (it shows lines like `INFO: 127.0.0.1 - "GET /api/... HTTP/1.1" 200 OK`).
2. Press **Ctrl + C**. Wait until you get the normal prompt back.
3. Start it again with the same command you used before. Press the **Up arrow** key to bring back the last command, then **Enter**. For example:

```bash
uvicorn app.main:app --reload --port 8080
```

(Use your own port: `8000` in the guide, `8080` if that's what you've been using. Your `(.venv)` must still be on; if the prompt doesn't start with `(.venv)`, run `source .venv/bin/activate` in `backend/` first.)

Wait for `Application startup complete.`, then reload the page.

**If you closed that Terminal window** and the backend is still running in the background, stop it by port (replace `8080` with your port):

```bash
lsof -ti :8080 | xargs kill
```

Then start it again from `backend/`:

```bash
cd ~/Desktop/thesis/student-athlete/backend && source .venv/bin/activate && uvicorn app.main:app --reload --port 8080
```

### 3.3 Restart the dev frontend (Mode A)

1. In the Terminal running `npm run dev`, press **Ctrl + C**.
2. If `package.json` changed, run `npm install` first.
3. Start it again:

```bash
npm run dev
```

### 3.4 New backend libraries

In `backend/` with `(.venv)` on:

```bash
pip install -r requirements-dev.txt
```

Then restart the backend (3.2).

---

## Reloading the page

- **Normal reload:** Cmd + R.
- **Hard reload** (skips the browser's cache; use this if a change still doesn't show): **Cmd + Shift + R**.

You stay signed in after a reload or a backend restart. Your account and data are in `backend/data/sideline.db` and aren't affected.

---

## Still seeing the old version?

Go through these in order:

1. **Right address?** In Mode B, `npm run build` changes what you see at the backend's port (`:8080`), not `:5173`. In Mode A, look at `:5173`.
2. **Build actually finished?** Scroll up in that Terminal and look for `✓ built in`. A red error means it didn't build.
3. **Hard reload:** Cmd + Shift + R.
4. **Right folder?** The app on your port must come from this project. Check with:

```bash
ps -o command= -p $(lsof -nP -tiTCP:8080 -sTCP:LISTEN | head -1)
```

   It should show a path inside `thesis/student-athlete/backend`.

5. **Two copies running?** Run the `lsof` command from Step 1. If you see more backends than you expect, stop the extra ones with Ctrl + C (or `lsof -ti :PORT | xargs kill`).

---

## Short version

Running at `:8080` (single server) and only frontend files changed:

```bash
cd ~/Desktop/thesis/student-athlete/frontend && npm run build
```

Then Cmd + Shift + R in the browser.

Backend settings, migrations or libraries changed: press Ctrl + C in the uvicorn Terminal, press Up arrow, press Enter.
