import random

import pytest

from app.ml import experiment as e
from app.ml.qlearning import APP_ALPHA, QLearner, compute_reward
from app.services.recommender import URGENCY_WEIGHT

PLAIN = e.Population("plain", e.ENV_TRAIN.learn_prob)


def step(**overrides) -> e.Step:
    values = dict(
        topic=0, state="m1-u0-t2-r0", action="practice", skipped=False, estimate_before=0.4, estimate_after=0.5,
        predicted_accuracy=0.5, answers=[True, False], answered_before=0, answered_after=2, days_to_due=None,
        minutes_before=60, minutes_after=40,
    )
    return e.Step(**{**values, **overrides})


def student() -> e.Student:
    return e.Student.draw(PLAIN, seed=1)


def test_urgency_weights_match_the_app():
    assert e.URGENCY_WEIGHT == URGENCY_WEIGHT


def test_students_are_the_same_for_every_policy():
    a, b = e.Student.draw(e.DEV_POPULATIONS[1], 7), e.Student.draw(e.DEV_POPULATIONS[1], 7)
    assert (a.known, a.minutes, a.deadline, a.learn_prob, a.skip_draws) == (b.known, b.minutes, b.deadline, b.learn_prob, b.skip_draws)
    rule = e.evaluate(e.RulePolicy, [e.DEV_POPULATIONS[1]], 0, 30)["dev_population"]["per_hour"]
    again = e.evaluate(e.RulePolicy, [e.DEV_POPULATIONS[1]], 0, 30)["dev_population"]["per_hour"]
    assert e.paired(rule, again) == {"mean": 0.0, "low": 0.0, "high": 0.0}


def test_baseline_updates_exactly_like_the_app():
    learner = e.new_learner(e.BASELINE, 0.1)
    reference = QLearner()
    e.QPolicy(e.BASELINE, learner, learn=True).observe(student(), step())
    next_state = e.make_state(0.5, None, 60, 0.0)
    expected = reference.update("m1-u0-t2-r0", "practice", compute_reward(0.4, 0.5, False), next_state,
                                e.eligible_actions(60, True, e.QUESTION_POOL))
    assert learner.q[("m1-u0-t2-r0", "practice")] == expected


def test_per_minute_reward_scales_by_length():
    variant = e.Variant("v", reward="per_minute", gamma=0.0, alpha=1.0)
    learner = e.new_learner(variant, 0.1)
    e.QPolicy(variant, learner, learn=True).observe(student(), step(action="revisit"))
    assert learner.q[("m1-u0-t2-r0", "revisit")] == pytest.approx(compute_reward(0.4, 0.5, False) * 25 / 35)


def test_reading_is_credited_by_the_next_answers():
    variant = e.Variant("v", reward="reading_credit", gamma=0.0, alpha=1.0)
    learner = e.new_learner(variant, 0.1)
    policy = e.QPolicy(variant, learner, learn=True)
    someone = student()
    policy.observe(someone, step(action="review_material", answers=[], estimate_after=0.4, predicted_accuracy=0.4))
    assert ("m1-u0-t2-r0", "review_material") not in learner.q
    policy.observe(someone, step(answers=[True, True, True, False]))
    assert learner.q[("m1-u0-t2-r0", "review_material")] == pytest.approx(0.1 + 2.0 * (0.75 - 0.4))


def test_unfinished_reading_gets_only_the_completion_bonus():
    variant = e.Variant("v", reward="reading_credit", gamma=0.0, alpha=1.0)
    learner = e.new_learner(variant, 0.1)
    policy = e.QPolicy(variant, learner, learn=True)
    someone = student()
    policy.observe(someone, step(action="review_material", answers=[]))
    policy.finish(someone)
    assert learner.q[("m1-u0-t2-r0", "review_material")] == pytest.approx(0.1)
    assert policy.pending == {}


def test_starting_values_gate_and_practice_count():
    eligible = ["review_material", "practice", "quiz"]
    without_prior = e.new_learner(e.Variant("v", prior=False), 0.1)
    assert without_prior.value("m0-u0-t2-r0", "review_material") == 0.0
    gated = e.new_learner(e.Variant("v", visit_gate=20), 1.0)  # would always explore without the gate
    choices = {gated.select("m2-u0-t2-r0", eligible, random.Random(i))[0] for i in range(20)}
    assert choices == {e.rule_choice("m2-u0-t2-r0", eligible)}
    counted = e.QPolicy(e.Variant("v", practice_count=True), e.new_learner(e.BASELINE, 0.1), learn=False)
    assert [counted.key("m1-u0-t2-r0", n) for n in (0, 5, 15)] == ["m1-u0-t2-r0-c0", "m1-u0-t2-r0-c1", "m1-u0-t2-r0-c2"]


def test_next_state_can_use_time_after_the_activity():
    variant = e.Variant("v", next_time="after", alpha=1.0)
    learner = e.new_learner(variant, 0.1)
    e.QPolicy(variant, learner, learn=True).observe(student(), step(minutes_before=60, minutes_after=10))
    # 10 minutes left fits no activity, so nothing is added for the next state.
    assert learner.q[("m1-u0-t2-r0", "practice")] == pytest.approx(compute_reward(0.4, 0.5, False))


def test_skipped_activities_use_no_time():
    always = e.Population("skips", e.ENV_TRAIN.learn_prob, skip_rate=10.0)
    outcome = e.run_episode(always, 3, e.RulePolicy())
    assert outcome["minutes"] == 0 and outcome["skipped"] > 0 and outcome["per_hour"] == 0.0


def test_combined_variant_merges_changes():
    merged = e.combine([e.Variant("a", reward="per_minute"), e.Variant("b", gamma=0.5)])
    assert e.changes(merged) == {"reward": "per_minute", "gamma": 0.5}


def test_tiny_experiment_reports_every_variant():
    variants = [e.Variant("reward_per_minute", "reward", reward="per_minute"), e.Variant("discount_0", "discount", gamma=0.0)]
    payload = e.run_experiment(e.Settings(students=10, repeats=1, variants=variants, pretrain_students=20))
    names = {v["name"] for v in payload["variants"]}
    assert {"baseline", "reward_per_minute", "discount_0"} <= names
    assert {"random", "fixed_sequence", "baseline:online", "baseline:frozen"} <= set(payload["held_out_vs_rule"])
    assert payload["chosen"] in names
    assert set(payload["adopted"].values()) <= {"reward_per_minute", "discount_0"}
    assert len(e.summary_lines(payload)) <= 30
    assert "| baseline |" in e.markdown(payload)


def test_app_learner_matches_the_chosen_variant():
    from_experiment = e.new_learner(e.Variant("combined", alpha=APP_ALPHA, shrinking_exploration=True), e.EPSILON)
    app = QLearner(alpha=APP_ALPHA, shrink_visits=e.SHRINK_VISITS)
    eligible = ["review_material", "practice", "quiz"]
    for i in range(120):
        state = f"m{i % 3}-u0-t2-r0"
        a, b = from_experiment.select(state, eligible, random.Random(i)), app.select(state, eligible, random.Random(i))
        assert a == b
        from_experiment.update(state, a[0], 0.1 * (i % 5), "m1-u0-t2-r0", eligible)
        app.update(state, b[0], 0.1 * (i % 5), "m1-u0-t2-r0", eligible)
    assert app.q == from_experiment.q
