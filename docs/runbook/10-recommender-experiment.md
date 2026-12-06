# 10. Recommender experiment

## 1. What and why

Tests whether any Q-learning variant picks better study activities than the simple mastery rule, using simulated students. This is Part B of the [recommender check](../plans/feature-3-recommender-check.md). The thesis uses its table.

It only simulates. It does not touch the app or its database.

## 2. Before you start

- Mac, in `backend/`. The app server can keep running.
- Nothing to back up.

## 3. Commands

```bash
cd ~/Desktop/thesis/student-athlete/backend
```

```bash
source .venv/bin/activate
```

First a tiny run to check everything works (a few seconds; its numbers mean nothing):

```bash
python -m app.cli experiment --quick --out /tmp/thesis-quick-check
```

Then the real run:

```bash
python -m app.cli experiment
```

## 4. How long

About 4 to 6 minutes for the real run. It prints which variant it is on.

## 5. What you should see

Lines like `variant 3 of 16: reward_reading_credit...`, then a summary of about 20 lines:

```
Held-out populations, topics per study hour vs the mastery rule (mean [95% range]):
  mastery_rule                       0.xxx per hour
  baseline                           +0.xxx [+0.xxx, +0.xxx]
  ...
Adopted on dev: ...
Chosen: ... Against the rule on held-out: better | worse | no clear difference (...)
Saved .../results/experiments/main/results.json and results.md in ... s
```

How to read it: each line is how much better (+) or worse (-) than the mastery rule a variant is, in topics learned per study hour. The range in brackets is the 95% range. If the whole range is above zero, that variant is better than the rule.

## 6. How to check it worked

```bash
ls results/experiments/main
```

It lists `results.json` and `results.md`. Open `results.md` to see the full tables.

## 7. If it fails

Send the last 30 lines of output. Running it again gives the same numbers (fixed seeds), so it is safe to rerun.

## 8. What to send back

The summary printed at the end. Then commit `results/experiments/main/` so the thesis numbers are saved with the code that made them.
