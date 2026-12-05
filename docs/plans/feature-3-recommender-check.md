# Build plan: recommender check

Written Dec 5, 2026. Not built yet. This is step 3 of [app-features.md](app-features.md) and covers Phase 8 of the [roadmap](improvement-roadmap.md).

## The question

The thesis says Q-learning picks a better next activity than a fixed rule. Right now the saved simulation does not show that (training environment, topics learned per study hour):

| Policy | Result |
|---|---|
| Simple mastery rule | 0.287 |
| Q-learning, still learning | 0.267 |
| Fixed order | 0.254 |
| Random | 0.245 |
| Q-learning, frozen after pretraining | 0.211 |

This feature answers it properly: first make sure the recommender behaves, then test fixes fairly, then decide what runs in the pilot.

Your app database already has a pretrained table (80 entries). Nothing here changes it until Part C.

## Problems found while reading the code

These are the likely reasons Q-learning loses. Each one becomes a variant to test, not a change made on faith.

1. **Reading earns nothing.** The reward is the change in the BKT estimate, and only answered questions move that estimate. "Review material" always earns the 0.1 bonus, even when the simulated student did learn.
2. **Time is ignored.** A 35-minute activity and a 15-minute one earn the same reward for the same gain, but the measure is gain per study hour.
3. **Pretraining never sees deadlines.** The simulator passes no deadline, so states with a deadline near never get trained. In the app they fall back to the hand-set starting values.
4. **The state has no practice count.** A topic answered 2 times and one answered 40 times look the same if mastery is similar.
5. **To check:** after an activity, the simulator builds the next state from the time available *before* the activity, not after.

## Part A: does it behave? (agent, quick) — done Dec 5

All checks passed with no code change (`backend/tests/test_recommender.py`). The open-activity check was already covered.

Tests in the app, on toy data. Already covered: starting quiz first, enrollment, fitting around commitments, skip penalty, privacy, eligibility rules.

Missing, to add:

- Mastered topics are never recommended.
- A topic with a close deadline is picked before an equal one without.
- "Review material" is never suggested for a topic with nothing to read.
- An open activity is returned again instead of making a new one.
- The "Why" text matches the state it was chosen in, and says so when it was an exploration step.
- A finished activity updates exactly one table entry, with the stored reward.

If a test fails, it is fixed before Part B, because Part B measures this same code.

## Part B: is it better? (agent writes, you run)

### Rules fixed before any tuning

Written into the code and the results, so the panel can see nothing was tuned on the test data:

- **Tuning environments:** the current training environment, plus a new one where each simulated student has their own learning speed.
- **Held-out environments (scoring only):** the current shifted and practice-heavy ones, plus a held-out population with their own learning speeds. Different random seeds from tuning.
- **Main measure:** topics truly learned per study hour (the simulator knows the truth; the app only has the estimate).
- **Paired comparison:** every policy meets the same simulated students (same seeds), and each result is shown as the difference from the mastery rule with a 95% range.
- **Every variant tried is reported**, including the ones that lose.

### What gets built

- `app/ml/experiment.py` and `python -m app.cli experiment --out results/experiments/<name>`.
- Variants, each switched on alone first, then the best ones together:
  - reward per minute (fixes problem 2);
  - reward from what was practiced, not only from the estimate (problem 1);
  - discount 0, 0.5 and 0.8; learning rate; exploration that shrinks over time;
  - starting values on or off;
  - practice count in the state (problem 4);
  - pretraining size; pretraining with deadlines (problem 3);
  - follow the rule until a table entry has enough visits.
- Simulator realism, each assumption written down in `EnvParams`: skipped activities, uneven free time, forgetting that grows with time since last study. Problem 5 is checked and fixed here.
- Output: full JSON in `results/experiments/`, a markdown table for the thesis, and a printed summary of 30 lines or fewer for you to paste back.

### Run card 10 (you)

`python -m app.cli experiment` on the Mac. No GPU needed. I will time a small run first and put the real duration on the card; expect minutes to about half an hour.

## Part C: decide what runs in the pilot

| If | Then |
|---|---|
| A variant beats the rule on held-out environments | It ships. I reset and retrain the table with it (`reset-q` command, run by you). |
| Nothing beats the rule | The thesis claim becomes "an adaptive layer, with the rule as the safe baseline". Q-learning can still run, or the rule runs; your call with your adviser. |

Either way:

- A setting `RECOMMENDER_POLICY` (`q_learning` or `rule`) in `.env.example`, so you can switch without a code change.
- Each recommendation records which policy and version made it (migration `0005`, run card 11), so pilot data can be split by it.
- The policy is frozen for the pilot: no tuning while students use it.

## You decide

- **Before Part B:** nothing.
- **At Part C:** which policy runs in the pilot, after seeing the table. Talk to your adviser early if the rule keeps winning; changing the claim late is harder.

## Risk

- Parts A and B: LOW. Tests and a separate command; the app does not change.
- Part C: MEDIUM. It changes what students are told to study, and adds a column to the database.

## Done when

You have a results table from your own run, every variant is in it, and a decision on which policy the pilot uses is written in `docs/HANDOFF.md`.
