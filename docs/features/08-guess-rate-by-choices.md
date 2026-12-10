# 08. Guess rate by number of choices

Status: built Dec 10, 2026. `bkt.guess_rate` (1 / number of choices) is used when answering, in `replay_mastery` and in the progress history; tests in `tests/test_bkt.py` and `tests/test_guess_rate.py`. `python -m app.cli recalc-mastery` (dry run; `--yes` saves) recalculates stored mastery: on Dec 10 every question in the app database had 4 choices, so it found nothing to change and was not run. The answer log keeps the values shown at the time

Step 8 of the [feature list](README.md). Size S; database change: no. Written Dec 6, 2026 as a short plan, after comparing with OpenTutor (which sets its BKT guess rate by question type).

**Why:** BKT asks "how likely is a correct answer from a student who does not know this?" Today every topic uses one value, 25% (`topics.p_g`), which fits 4 choices. But a question can have 2 to 6 choices. On a true/false question a blind guess is right half the time, so a correct answer there is weaker evidence than on a 4-choice question, and mastery rises too fast. The generator will write true/false questions, so this grows once it is in use.

**What the student gets:** nothing visible. Mastery moves less after a correct true/false answer and a bit more after a correct 5- or 6-choice answer.

**Work**
- Guess rate per answer: `1 / number of choices`, from `questions.choices`. No new column.
- `bkt.update` and `bkt.trace` take the guess rate per answer; the other three values stay per topic.
- Used everywhere mastery is computed: answering (`services/assessment.py`), `replay_mastery`, progress history.
- `p_g + p_s` must stay below 1: with 2 choices that is 0.5 + 0.10, which is fine.
- The simulator and experiment keep 4 choices, so the [recommender results](03-recommender-check.md) stay valid.

**Side effects**
- Mastery already stored is not recalculated on its own. A student's next answer continues from the old value; a replay (after a report) uses the new rule. Either recalculate everyone once with a command you run, or leave old values.
- A topic with many true/false questions needs more correct answers to reach mastery (95%).

**Tests:** 4 choices gives exactly today's numbers; a correct true/false answer raises mastery less than a correct 4-choice one; a replay matches answering live.

**You decide:**
- Build it before the pilot or leave it as future work. It changes how mastery is calculated, so check with your adviser. It must not change during the pilot.
- If built: recalculate stored mastery once (run card), or leave it.

**Done when:** a correct true/false answer moves mastery less than a correct 4-choice answer, and all existing tests still pass.

**Risk:** MEDIUM (changes mastery values; no database change).
