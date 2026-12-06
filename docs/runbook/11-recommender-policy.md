# 11 Switch the app to the chosen recommender

## 1. What and why

Part C of the [recommender check](../features/03-recommender-check.md). The app now runs the Q-learning settings chosen by the experiment in card 10 (learning rate 0.05, exploration that shrinks in a state as it gets more updates). This card:

- adds a `policy` column to `recommendations` (migration `0005_recommendation_policy`), so pilot data can be split by which policy and version chose each activity. Old rows are labelled `q_learning:v0`, new ones `q_learning:v1` (or `rule:v1`);
- replaces the shared Q-table (80 entries today, pretrained with the old settings) with one pretrained with the new settings, using the same simulated students as the experiment.

What students see does not change: the same screens and the same kinds of activity. After this card the "Why" text will rarely say "exploration step": pretraining gives most states enough updates that exploration is almost off, which is what the experiment tested.

## 2. Before you start

- Mac, with the app server **stopped**. A server running with `--reload` migrates the database on its own.
- Do the backup **before** anything else. `reset-q` deletes the current table; only the backup can bring it back.

## 3. Commands

```bash
cd ~/Desktop/thesis/student-athlete/backend
```

```bash
source .venv/bin/activate
```

```bash
cp data/sideline.db data/sideline-before-0005.db
```

```bash
python -m app.cli migrate
```

```bash
python -m app.cli reset-q
```

It only says what it would delete. If that looks right, run it for real:

```bash
python -m app.cli reset-q --yes
```

Then add this line to `backend/.env` (it is the default, but writing it down makes the pilot setting visible):

```
RECOMMENDER_POLICY=q_learning
```

Start the server again, in its tmux pane:

```bash
uvicorn app.main:app --reload --port 8000
```

## 4. How long

About 10 seconds in all (`reset-q` takes about 1 second).

## 5. What you should see

```
Database schema is up to date.
This deletes all 80 Q-table entries and pretrains a new table from 5000 simulated students. Back up the database first, then run again with --yes.
Deleted 80 Q-table entries. Pretrained 71 new ones from 5000 simulated students (learning rate 0.05, shrinking exploration).
```

The counts may differ a little.

## 6. How to check it worked

```bash
sqlite3 data/sideline.db "select version_num from alembic_version"
```

It prints `0005_recommendation_policy`.

```bash
sqlite3 data/sideline.db "select policy, count(*) from recommendations group by policy"
```

Old rows show `q_learning:v0`. In the app, press "Get next activity" on Today, then run the same line again: one row now shows `q_learning:v1`.

## 7. If it fails

- Stop the server, put the backup back, then send the error:

```bash
cp data/sideline-before-0005.db data/sideline.db
```

- To run the plain mastery rule instead (no code change): set `RECOMMENDER_POLICY=rule` in `backend/.env` and restart the server. The rule does not learn, so it leaves the table alone.
- To remove the column later: `alembic downgrade 0004_question_reports`.

## 8. What to send back

The output of `reset-q --yes` and the two `sqlite3` lines from step 6. Then commit. From then on the policy is frozen: no setting changes while students use the app in the pilot.
