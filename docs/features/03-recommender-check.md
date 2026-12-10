# 03. Recommender check

Status: done. Parts A and B done; Part C built Dec 6, 2026 and run Dec 10, 2026 (card 11: migration 0005, Q-table rebuilt, 71 entries). Policy frozen for the pilot.

Written Dec 5, 2026. This is step 3 of the [feature list](README.md) and covers Phase 8 of the [roadmap](../plans/improvement-roadmap.md).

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

## Part B: is it better? (agent writes, you run) — built Dec 6

Code: `backend/app/ml/experiment.py`, tests in `backend/tests/test_experiment.py`. Run with [card 10](../runbook/10-recommender-experiment.md).

Built as planned, with these details:

- Problem 5 is not a simulator-only bug: the app also builds the next state from the time available when the activity was suggested. It is tested as the variant `next_state_after_activity` instead of being changed.
- "Reading credit": an activity without questions is rewarded later, when the next questions on that topic show whether the student answered better than BKT predicted before the reading. The app has this data, so it could adopt it.
- Longer activities are skipped more often in the realistic populations; a skip uses no time and costs the usual penalty.
- Each variant is pretrained 3 times with different seeds; results average them and the JSON lists each repeat.
- The final choice is made automatically from development results: each option is adopted only if it beats the baseline with its whole 95% range above zero; adopted options are then combined and the best on development is chosen.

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

### Results (run Dec 6, `backend/results/experiments/main/results.md`)

- Chosen on development data: **combined** = learning rate 0.05 + shrinking exploration. The other options did not beat the baseline on development data.
- Held-out, against the mastery rule: **+0.042 [+0.038, +0.045]** topics per study hour (rule: 0.191).
- Per population (topics per study hour, rule vs combined): train 0.289 vs 0.295, dev 0.206 vs 0.204, shifted 0.242 vs 0.274, practice-heavy 0.199 vs 0.274, held-out realistic 0.133 vs 0.151.
- Reading: where students learn the way the rule assumes, Q-learning ties it; where they learn differently (practice-heavy), it adapts and wins. Even random beats the rule there, so the rule's fixed assumptions are the weak point.
- `reward_per_minute_reading_credit` looks best on held-out (+0.079) but was worse on development data. Picking it now would mean choosing on the test data, so it stays a reported result, not the choice.

## Part C: decide what runs in the pilot

| If | Then |
|---|---|
| A variant beats the rule on held-out environments | It ships. I reset and retrain the table with it (`reset-q` command, run by you). |
| Nothing beats the rule | The thesis claim becomes "an adaptive layer, with the rule as the safe baseline". Q-learning can still run, or the rule runs; your call with your adviser. |

Either way:

- A setting `RECOMMENDER_POLICY` (`q_learning` or `rule`) in `.env.example`, so you can switch without a code change.
- Each recommendation records which policy and version made it (migration `0005`, run card 11), so pilot data can be split by it.
- The policy is frozen for the pilot: no tuning while students use it.

### Built Dec 6 (run with [card 11](../runbook/11-recommender-policy.md))

- Decision: the first row applies. **Q-learning with the "combined" settings runs in the pilot** (learning rate 0.05, exploration that shrinks per state), with the mastery rule as the reported baseline.
- `app/ml/qlearning.py`: `APP_ALPHA`, `SHRINK_VISITS`, `QLearner.exploration()` and `rule_choice()`. The experiment imports the same rule and shrink setting, and a test checks that the app's learner makes the same choices and updates as the experiment's "combined".
- `RECOMMENDER_POLICY` setting (`q_learning` default, or `rule`). Under `rule` the table is not updated.
- `recommendations.policy` (migration `0005_recommendation_policy`): `q_learning:v1` or `rule:v1`; older rows `q_learning:v0`. Included in `export-logs`. Bump the version in `POLICY_VERSIONS` (`services/recommender.py`) whenever settings change.
- `python -m app.cli reset-q --yes`: deletes the table and pretrains a new one with the app's settings (`experiment.pretrain`, 5000 simulated students, about 1 second).
- Effect to know: after pretraining most states have many updates, so exploration is almost off and the "Why" text rarely says "exploration step". The experiment measured exactly this setup.

## You decide

- **Before Part B:** nothing.
- **At Part C:** which policy runs in the pilot, after seeing the table. Talk to your adviser early if the rule keeps winning; changing the claim late is harder.

## Risk

- Parts A and B: LOW. Tests and a separate command; the app does not change.
- Part C: MEDIUM. It changes what students are told to study, and adds a column to the database.

## Done when

You have a results table from your own run, every variant is in it, and a decision on which policy the pilot uses is written in `docs/HANDOFF.md`.
