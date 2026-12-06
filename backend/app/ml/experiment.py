"""Recommender experiment: does any Q-learning variant beat the simple mastery rule?

Everything here is SIMULATION. Simulated students follow assumed rules (see `Population`); results show how
policies behave under those assumptions, not how real student-athletes learn.

The protocol is fixed in code, before any results are seen:
- Options are chosen on development populations only, with their own random seeds.
- Held-out populations, with other settings and other seeds, are used only for scoring.
- Main measure: topics truly learned per study hour (the simulator knows what each student really knows).
- Every policy meets the same simulated students: each student's traits, free time, forgetting and skips come
  from their own random streams, so differences come from the policy (common random numbers).
- Results are reported as paired differences with a 95% range, and every variant tried is reported.

The app is not changed by this module; it only reuses the app's BKT update and Q-learning pieces.
"""

import math
import random
import statistics
from collections.abc import Callable, Iterable
from dataclasses import asdict, dataclass, field, fields, replace
from typing import Protocol

from app.ml import bkt
from app.ml.qlearning import (
    ACTIONS,
    ACTIVITY_MINUTES,
    ACTIVITY_QUESTIONS,
    ALPHA,
    EPSILON,
    GAMMA,
    QLearner,
    compute_reward,
    eligible_actions,
    make_state,
    prior_q,
    urgency_bucket,
)
from app.ml.simulator import (
    DAILY_MINUTES_CHOICES,
    DAILY_MINUTES_WEIGHTS,
    ENV_EVAL_PRACTICE_HEAVY,
    ENV_EVAL_SHIFTED,
    ENV_TRAIN,
    SIM_BKT,
)

TOPICS = 5
DAYS = 28
ACTIVITIES_PER_DAY = 2
QUESTION_POOL = 20  # every simulated topic has enough questions for every activity
REFERENCE_MINUTES = 25  # a 25-minute activity keeps its reward unchanged under the per-minute reward
READING_CREDIT_SCALE = 2.0  # reward per point of accuracy above what BKT predicted before the reading
SHRINK_VISITS = 50  # shrinking exploration: the chance halves after this many updates in a state
GATE_VISITS = 20
PRETRAIN_STUDENTS = 5000  # what `python -m app.cli pretrain` uses for the app's table
PRETRAIN_EPSILON = 0.2
# Same values as app.services.recommender.URGENCY_WEIGHT (a test checks they match).
URGENCY_WEIGHT = {0: 0.0, 1: 0.3, 2: 0.6}
# Free time in game weeks: more days with little or no time.
GAME_WEEK_WEIGHTS = [0.35, 0.25, 0.20, 0.10, 0.08, 0.02]

DEV_SEED_BASE = 1_000_000
HELD_OUT_SEED_BASE = 2_000_000
PRETRAIN_SEED_BASE = 10_000_000
MAX_STUDENTS = 1_000_000  # keeps the seed ranges apart

DISCLAIMER = "Simulation only. Activity effects and student behavior are assumed; results do not describe real learners."
PROTOCOL = [
    "Options are chosen on development populations only; held-out populations are used only for scoring.",
    "Development and held-out populations use different settings and different random seeds.",
    "Main measure: topics truly learned per study hour.",
    "Every policy meets the same simulated students (common random numbers).",
    "Results are paired differences with a 95% range; every variant tried is reported.",
]


@dataclass(frozen=True)
class Population:
    """A group of simulated students. Every value is an assumption, not a measurement."""

    name: str
    learn_prob: dict[str, float]  # mean chance that one activity teaches a topic the student does not know
    speed_spread: float = 0.0  # each student's chance per activity = mean x uniform(1 - spread, 1 + spread)
    daily_forgetting: float = 0.01  # chance per day that a known topic is forgotten
    forgetting_growth: float = 0.0  # extra chance per day since the topic was last studied (up to 14 days)
    skip_rate: float = 0.0  # chance a 25-minute activity is skipped; longer ones are skipped more often
    game_weeks: bool = False  # weeks 2 and 4 have less free time
    deadlines: bool = False  # each topic has one deadline within the 4 weeks


DEV_POPULATIONS = [
    Population("train_env", ENV_TRAIN.learn_prob),
    Population(
        "dev_population", ENV_TRAIN.learn_prob, speed_spread=0.5, daily_forgetting=0.005,
        forgetting_growth=0.002, skip_rate=0.15, game_weeks=True, deadlines=True,
    ),
]
HELD_OUT_POPULATIONS = [
    Population("shifted_env", ENV_EVAL_SHIFTED.learn_prob),
    Population("practice_heavy_env", ENV_EVAL_PRACTICE_HEAVY.learn_prob),
    Population(
        "held_out_population", ENV_EVAL_SHIFTED.learn_prob, speed_spread=0.6, daily_forgetting=0.005,
        forgetting_growth=0.003, skip_rate=0.2, game_weeks=True, deadlines=True,
    ),
]
PRETRAIN_POPULATION = Population("pretrain", ENV_TRAIN.learn_prob)


@dataclass(frozen=True)
class Variant:
    """One way of running Q-learning. The baseline matches the app today."""

    name: str
    group: str = "baseline"
    reward: str = "estimate"  # estimate | per_minute | reading_credit | per_minute_reading_credit
    gamma: float = GAMMA
    alpha: float = ALPHA
    shrinking_exploration: bool = False
    prior: bool = True
    practice_count: bool = False
    pretrain_students: int = PRETRAIN_STUDENTS
    pretrain_deadlines: bool = False
    visit_gate: int = 0
    next_time: str = "before"  # free time used for the next state: before the activity (as the app does) or after


BASELINE = Variant("baseline")
SINGLE_VARIANTS = [
    Variant("reward_per_minute", "reward", reward="per_minute"),
    Variant("reward_reading_credit", "reward", reward="reading_credit"),
    Variant("reward_per_minute_reading_credit", "reward", reward="per_minute_reading_credit"),
    Variant("discount_0", "discount", gamma=0.0),
    Variant("discount_0.5", "discount", gamma=0.5),
    Variant("learning_rate_0.05", "learning_rate", alpha=0.05),
    Variant("learning_rate_0.3", "learning_rate", alpha=0.3),
    Variant("shrinking_exploration", "exploration", shrinking_exploration=True),
    Variant("no_starting_values", "starting_values", prior=False),
    Variant("practice_count_in_state", "state", practice_count=True),
    Variant("pretrain_1000", "pretrain_size", pretrain_students=1000),
    Variant("pretrain_20000", "pretrain_size", pretrain_students=20000),
    Variant("pretrain_with_deadlines", "pretrain_deadlines", pretrain_deadlines=True),
    Variant("rule_until_20_visits", "visit_gate", visit_gate=GATE_VISITS),
    Variant("next_state_after_activity", "next_state_time", next_time="after"),
]


def changes(variant: Variant) -> dict:
    """Settings in which a variant differs from the baseline."""
    return {
        f.name: getattr(variant, f.name)
        for f in fields(Variant)
        if f.name not in ("name", "group") and getattr(variant, f.name) != getattr(BASELINE, f.name)
    }


def combine(variants: Iterable[Variant]) -> Variant:
    merged = BASELINE
    for variant in variants:
        merged = replace(merged, **changes(variant))
    return replace(merged, name="combined", group="combined")


# ---------- simulated students ----------

@dataclass
class Student:
    known: list[bool]
    estimate: list[float]
    answered: list[int]
    last_day: list[int | None]
    deadline: list[int | None]
    learn_prob: dict[str, float]
    guess: float
    slip: float
    minutes: list[int]
    forget_draws: list[list[float]]
    skip_draws: list[list[float]]

    @classmethod
    def draw(cls, population: Population, seed: int, topics: int = TOPICS, days: int = DAYS) -> "Student":
        traits = random.Random(f"{seed}:traits")
        timeline = random.Random(f"{seed}:timeline")
        spread = population.speed_spread
        learn_prob = {
            a: min(0.95, population.learn_prob[a] * traits.uniform(1 - spread, 1 + spread)) for a in ACTIONS
        }
        minutes = []
        for day in range(days):
            busy = population.game_weeks and (day // 7) % 2 == 1
            weights = GAME_WEEK_WEIGHTS if busy else DAILY_MINUTES_WEIGHTS
            minutes.append(timeline.choices(DAILY_MINUTES_CHOICES, weights)[0])
        return cls(
            known=[traits.random() < SIM_BKT.p_l0 for _ in range(topics)],
            estimate=[SIM_BKT.p_l0] * topics,
            answered=[0] * topics,
            last_day=[None] * topics,
            deadline=[traits.randint(3, days - 1) if population.deadlines else None for _ in range(topics)],
            learn_prob=learn_prob,
            guess=traits.uniform(0.15, 0.30),
            slip=traits.uniform(0.05, 0.15),
            minutes=minutes,
            forget_draws=[[timeline.random() for _ in range(topics)] for _ in range(days)],
            skip_draws=[[timeline.random() for _ in range(ACTIVITIES_PER_DAY)] for _ in range(days)],
        )

    def days_to_due(self, topic: int, day: int) -> float | None:
        due = self.deadline[topic]
        return None if due is None or day > due else float(due - day)


def pick_topic(student: Student, day: int) -> int | None:
    """The app's topic choice: lowest mastery plus urgency; ties go to the first topic."""
    best, best_score = None, -1.0
    for i, estimate in enumerate(student.estimate):
        if bkt.is_mastered(estimate):
            continue
        score = (1.0 - estimate) + URGENCY_WEIGHT[urgency_bucket(student.days_to_due(i, day))]
        if score > best_score:
            best, best_score = i, score
    return best


@dataclass
class Step:
    """What happened in one recommended activity; everything here is observable in the app."""

    topic: int
    state: str
    action: str
    skipped: bool
    estimate_before: float
    estimate_after: float
    predicted_accuracy: float
    answers: list[bool]
    answered_before: int
    answered_after: int
    days_to_due: float | None
    minutes_before: float
    minutes_after: float


class Policy(Protocol):
    def choose(self, state: str, eligible: list[str], student: Student, topic: int, rng: random.Random) -> str: ...
    def observe(self, student: Student, step: Step) -> None: ...
    def finish(self, student: Student) -> None: ...


def run_episode(population: Population, seed: int, policy: Policy) -> dict[str, float]:
    student = Student.draw(population, seed)
    outcomes = random.Random(f"{seed}:outcomes")
    choices = random.Random(f"{seed}:policy")
    known_start = sum(student.known)
    minutes_used = skipped = 0
    for day in range(DAYS):
        for i in range(TOPICS):
            last = student.last_day[i]
            since = min(14, day - last if last is not None else day)
            chance = population.daily_forgetting + population.forgetting_growth * since
            if student.known[i] and student.forget_draws[day][i] < chance:
                student.known[i] = False
        remaining = student.minutes[day]
        for slot in range(ACTIVITIES_PER_DAY):
            topic = pick_topic(student, day)
            if topic is None:
                break
            eligible = eligible_actions(remaining, True, QUESTION_POOL)
            if not eligible:
                break
            last = student.last_day[topic]
            days_to_due = student.days_to_due(topic, day)
            state = make_state(student.estimate[topic], days_to_due, remaining, None if last is None else (day - last) * 24.0)
            action = policy.choose(state, eligible, student, topic, choices)
            length = ACTIVITY_MINUTES[action]
            before = student.estimate[topic]
            step = Step(
                topic, state, action, False, before, before, bkt.predict_correct(before, SIM_BKT), [],
                student.answered[topic], student.answered[topic], days_to_due, remaining, remaining,
            )
            if student.skip_draws[day][slot] < population.skip_rate * length / REFERENCE_MINUTES:
                step.skipped = True
                skipped += 1
                policy.observe(student, step)
                continue
            if not student.known[topic] and outcomes.random() < student.learn_prob[action]:
                student.known[topic] = True
            for _ in range(ACTIVITY_QUESTIONS[action]):
                p_correct = (1.0 - student.slip) if student.known[topic] else student.guess
                correct = outcomes.random() < p_correct
                student.estimate[topic] = bkt.update(student.estimate[topic], correct, SIM_BKT)
                step.answers.append(correct)
            student.answered[topic] += len(step.answers)
            student.last_day[topic] = day
            remaining -= length
            minutes_used += length
            step.estimate_after, step.answered_after, step.minutes_after = student.estimate[topic], student.answered[topic], remaining
            policy.observe(student, step)
    policy.finish(student)
    gained = sum(student.known) - known_start
    return {
        "per_hour": gained / (minutes_used / 60.0) if minutes_used else 0.0,
        "gained": float(gained),
        "minutes": float(minutes_used),
        "skipped": float(skipped),
    }


# ---------- policies ----------

def rule_choice(state: str, eligible: list[str]) -> str:
    """The mastery rule: the action with the highest hand-set starting value."""
    return max(eligible, key=lambda a: prior_q(state, a))


class RulePolicy:
    def choose(self, state, eligible, student, topic, rng):
        return rule_choice(state, eligible)

    def observe(self, student, step):
        pass

    def finish(self, student):
        pass


class RandomPolicy(RulePolicy):
    def choose(self, state, eligible, student, topic, rng):
        return rng.choice(eligible)


class FixedSequencePolicy(RulePolicy):
    """Cycles through the activities in a fixed order, per student."""

    def __init__(self) -> None:
        self.pointer: dict[int, int] = {}

    def choose(self, state, eligible, student, topic, rng):
        key = id(student)
        for _ in range(len(ACTIONS)):
            action = ACTIONS[self.pointer.get(key, 0) % len(ACTIONS)]
            self.pointer[key] = self.pointer.get(key, 0) + 1
            if action in eligible:
                return action
        return eligible[0]

    def finish(self, student):
        self.pointer.pop(id(student), None)


@dataclass
class VariantLearner(QLearner):
    use_prior: bool = True
    shrinking: bool = False
    gate: int = 0
    state_updates: dict[str, int] = field(default_factory=dict)

    def value(self, state: str, action: str) -> float:
        return self.q.get((state, action), prior_q(state, action) if self.use_prior else 0.0)

    def select(self, state, eligible, rng, explore=True):
        if not eligible:
            raise ValueError("no eligible actions")
        if self.gate and sum(self.visits.get((state, a), 0) for a in eligible) < self.gate:
            return rule_choice(state, eligible), False
        epsilon = self.epsilon
        if self.shrinking:
            epsilon *= SHRINK_VISITS / (SHRINK_VISITS + self.state_updates.get(state, 0))
        if explore and rng.random() < epsilon:
            return rng.choice(eligible), True
        best = max(self.value(state, a) for a in eligible)
        return rng.choice([a for a in eligible if self.value(state, a) == best]), False

    def update(self, state, action, reward, next_state, next_eligible):
        self.state_updates[state] = self.state_updates.get(state, 0) + 1
        return super().update(state, action, reward, next_state, next_eligible)

    def copy(self) -> "VariantLearner":
        return replace(self, q=dict(self.q), visits=dict(self.visits), state_updates=dict(self.state_updates))


def practice_bucket(answered: int) -> int:
    return 0 if answered < 5 else 1 if answered < 15 else 2


def clip_reward(value: float) -> float:
    return max(-1.0, min(2.0, value))


class QPolicy:
    """Q-learning as the app runs it, with the variant's changes. `learn=False` freezes the table."""

    def __init__(self, variant: Variant, learner: VariantLearner, learn: bool) -> None:
        self.variant, self.learner, self.learn = variant, learner, learn
        self.pending: dict[tuple[int, int], list[tuple]] = {}

    def key(self, state: str, answered: int) -> str:
        return f"{state}-c{practice_bucket(answered)}" if self.variant.practice_count else state

    def choose(self, state, eligible, student, topic, rng):
        return self.learner.select(self.key(state, student.answered[topic]), eligible, rng, explore=self.learn)[0]

    def _scaled(self, reward: float, action: str) -> float:
        if "per_minute" in self.variant.reward:
            return clip_reward(reward * REFERENCE_MINUTES / ACTIVITY_MINUTES[action])
        return reward

    def observe(self, student: Student, step: Step) -> None:
        if not self.learn:
            return
        state = self.key(step.state, step.answered_before)
        minutes = step.minutes_before if self.variant.next_time == "before" else step.minutes_after
        next_state = self.key(make_state(step.estimate_after, step.days_to_due, minutes, 0.0), step.answered_after)
        next_eligible = eligible_actions(minutes, True, QUESTION_POOL)
        pending = self.pending.setdefault((id(student), step.topic), [])
        if step.skipped:
            self.learner.update(state, step.action, compute_reward(0, 0, True), next_state, next_eligible)
            return
        if not step.answers and "reading_credit" in self.variant.reward:
            # Credited later, when the next questions on this topic show whether the student beat the prediction.
            pending.append((state, step.action, next_state, next_eligible, step.predicted_accuracy))
            return
        reward = compute_reward(step.estimate_before, step.estimate_after, False)
        self.learner.update(state, step.action, self._scaled(reward, step.action), next_state, next_eligible)
        if step.answers and pending:
            accuracy = sum(step.answers) / len(step.answers)
            for s, action, s_next, eligible, predicted in pending:
                credit = clip_reward(0.1 + READING_CREDIT_SCALE * (accuracy - predicted))
                self.learner.update(s, action, self._scaled(credit, action), s_next, eligible)
            pending.clear()

    def finish(self, student: Student) -> None:
        for (owner, _), items in list(self.pending.items()):
            if owner != id(student):
                continue
            for s, action, s_next, eligible, _ in items:
                self.learner.update(s, action, self._scaled(0.1, action), s_next, eligible)
        self.pending = {k: v for k, v in self.pending.items() if k[0] != id(student)}


def new_learner(variant: Variant, epsilon: float) -> VariantLearner:
    return VariantLearner(
        alpha=variant.alpha, gamma=variant.gamma, epsilon=epsilon,
        use_prior=variant.prior, shrinking=variant.shrinking_exploration, gate=variant.visit_gate,
    )


def pretrain(variant: Variant, repeat: int, students: int | None = None) -> VariantLearner:
    learner = new_learner(variant, PRETRAIN_EPSILON)
    population = replace(PRETRAIN_POPULATION, deadlines=variant.pretrain_deadlines)
    policy = QPolicy(variant, learner, learn=True)
    base = PRETRAIN_SEED_BASE + repeat * MAX_STUDENTS
    for i in range(variant.pretrain_students if students is None else students):
        run_episode(population, base + i, policy)
    learner.epsilon = EPSILON
    return learner


# ---------- evaluation ----------

Outcomes = dict[str, dict[str, list[float]]]  # population -> metric -> one value per student


def evaluate(make_policy: Callable[[], Policy], populations: list[Population], seed_base: int, students: int) -> Outcomes:
    """One policy object per population, shared by all its students (the app shares one table)."""
    results: Outcomes = {}
    for population in populations:
        policy = make_policy()
        runs = [run_episode(population, seed_base + i, policy) for i in range(students)]
        results[population.name] = {metric: [r[metric] for r in runs] for metric in runs[0]}
    return results


def average_repeats(repeats: list[Outcomes]) -> Outcomes:
    return {
        pop: {metric: [statistics.fmean(v) for v in zip(*(r[pop][metric] for r in repeats))] for metric in repeats[0][pop]}
        for pop in repeats[0]
    }


def paired(a: list[float], b: list[float]) -> dict[str, float]:
    """Mean of a - b with a 95% range, for values measured on the same students."""
    diffs = [x - y for x, y in zip(a, b, strict=True)]
    mean = statistics.fmean(diffs)
    half = 1.96 * statistics.stdev(diffs) / math.sqrt(len(diffs)) if len(diffs) > 1 else 0.0
    return {"mean": round(mean, 4), "low": round(mean - half, 4), "high": round(mean + half, 4)}


def pooled(outcomes: Outcomes, populations: list[Population]) -> list[float]:
    return [v for p in populations for v in outcomes[p.name]["per_hour"]]


def verdict(diff: dict[str, float]) -> str:
    if diff["low"] > 0:
        return "better"
    if diff["high"] < 0:
        return "worse"
    return "no clear difference"


@dataclass
class Settings:
    students: int = 2000
    repeats: int = 3
    variants: list[Variant] = field(default_factory=lambda: list(SINGLE_VARIANTS))
    pretrain_students: int | None = None  # overrides every variant's pretraining size (quick runs only)


def run_experiment(settings: Settings, progress: Callable[[str], None] = lambda _: None) -> dict:
    if not 1 < settings.students < MAX_STUDENTS:
        raise ValueError("students must be between 2 and 999,999")
    populations = DEV_POPULATIONS + HELD_OUT_POPULATIONS

    def score(make_policy: Callable[[], Policy]) -> Outcomes:
        return {
            **evaluate(make_policy, DEV_POPULATIONS, DEV_SEED_BASE, settings.students),
            **evaluate(make_policy, HELD_OUT_POPULATIONS, HELD_OUT_SEED_BASE, settings.students),
        }

    outcomes: dict[str, Outcomes] = {
        "mastery_rule": score(RulePolicy),
        "random": score(RandomPolicy),
        "fixed_sequence": score(FixedSequencePolicy),
    }
    per_repeat: dict[str, list[float]] = {}

    def run_variant(variant: Variant) -> None:
        online, frozen = [], []
        for repeat in range(settings.repeats):
            trained = pretrain(variant, repeat, settings.pretrain_students)
            online.append(score(lambda: QPolicy(variant, trained.copy(), learn=True)))
            frozen.append(score(lambda: QPolicy(variant, trained, learn=False)))
        outcomes[f"{variant.name}:online"] = average_repeats(online)
        outcomes[f"{variant.name}:frozen"] = average_repeats(frozen)
        per_repeat[variant.name] = [round(statistics.fmean(pooled(o, HELD_OUT_POPULATIONS)), 4) for o in online]

    variants = [BASELINE, *settings.variants]
    for number, variant in enumerate(variants, start=1):
        progress(f"variant {number} of {len(variants)}: {variant.name}")
        run_variant(variant)

    # Choose on development populations only.
    dev = {v.name: pooled(outcomes[f"{v.name}:online"], DEV_POPULATIONS) for v in variants}
    dev_vs_baseline = {v.name: paired(dev[v.name], dev[BASELINE.name]) for v in settings.variants}
    adopted: dict[str, Variant] = {}
    for variant in settings.variants:
        diff = dev_vs_baseline[variant.name]
        best = adopted.get(variant.group)
        if diff["low"] > 0 and (best is None or diff["mean"] > dev_vs_baseline[best.name]["mean"]):
            adopted[variant.group] = variant
    candidates = [BASELINE, *adopted.values()]
    if len(adopted) > 1:
        combined = combine(adopted.values())
        progress("combined variant")
        run_variant(combined)
        variants.append(combined)
        dev[combined.name] = pooled(outcomes["combined:online"], DEV_POPULATIONS)
        dev_vs_baseline[combined.name] = paired(dev[combined.name], dev[BASELINE.name])
        candidates.append(combined)
    chosen = max(candidates, key=lambda v: statistics.fmean(dev[v.name]))

    # Score on held-out populations.
    rule = pooled(outcomes["mastery_rule"], HELD_OUT_POPULATIONS)
    held_out_vs_rule = {key: paired(pooled(o, HELD_OUT_POPULATIONS), rule) for key, o in outcomes.items() if key != "mastery_rule"}
    final = held_out_vs_rule[f"{chosen.name}:online"]
    summary = {
        key: {pop: {metric: round(statistics.fmean(values), 4) for metric, values in o[pop].items()} for pop in o}
        for key, o in outcomes.items()
    }
    return {
        "disclaimer": DISCLAIMER,
        "protocol": PROTOCOL,
        "settings": {
            "students_per_population": settings.students,
            "repeats": settings.repeats,
            "pretrain_students_override": settings.pretrain_students,
            "seed_bases": {"dev": DEV_SEED_BASE, "held_out": HELD_OUT_SEED_BASE, "pretrain": PRETRAIN_SEED_BASE},
        },
        "populations": {"dev": [asdict(p) for p in DEV_POPULATIONS], "held_out": [asdict(p) for p in HELD_OUT_POPULATIONS]},
        "variants": [{**asdict(v), "changes": changes(v)} for v in variants],
        "results": summary,
        "dev_vs_baseline": dev_vs_baseline,
        "held_out_vs_rule": held_out_vs_rule,
        "held_out_per_repeat": per_repeat,
        "adopted": {group: v.name for group, v in adopted.items()},
        "chosen": chosen.name,
        "verdict": {"chosen": chosen.name, "vs_mastery_rule": final, "result": verdict(final)},
        "population_names": [p.name for p in populations],
    }


# ---------- reports ----------

def _range(diff: dict[str, float]) -> str:
    return f"{diff['mean']:+.3f} [{diff['low']:+.3f}, {diff['high']:+.3f}]"


def _held_out_mean(payload: dict, key: str) -> float:
    return statistics.fmean(payload["results"][key][p["name"]]["per_hour"] for p in payload["populations"]["held_out"])


def markdown(payload: dict) -> str:
    vs_rule = payload["held_out_vs_rule"]
    lines = [
        "# Recommender experiment",
        "",
        f"_{payload['disclaimer']}_",
        "",
        "Protocol, fixed before the run:",
        "",
        *[f"- {rule}" for rule in payload["protocol"]],
        "",
        f"Students per population: {payload['settings']['students_per_population']}. "
        f"Pretraining repeats per variant: {payload['settings']['repeats']}.",
        "",
        "## Result",
        "",
        f"Chosen on development populations: **{payload['chosen']}** "
        f"(options adopted: {', '.join(payload['adopted'].values()) or 'none'}).",
        f"On held-out populations, against the mastery rule: {_range(payload['verdict']['vs_mastery_rule'])} "
        f"topics per study hour, **{payload['verdict']['result']}**.",
        "",
        "## Every variant",
        "",
        "Topics learned per study hour on held-out populations, and the paired difference from the mastery rule "
        "(mean [95% range]). Online means the table keeps learning, as in the app.",
        "",
        "| Policy | Changes | Held-out per hour | Online vs rule | Frozen vs rule | Dev vs baseline |",
        "|---|---|---|---|---|---|",
        f"| mastery_rule | | {_held_out_mean(payload, 'mastery_rule'):.3f} | | | |",
    ]
    for name in ("random", "fixed_sequence"):
        lines.append(f"| {name} | | {_held_out_mean(payload, name):.3f} | {_range(vs_rule[name])} | | |")
    for variant in payload["variants"]:
        name = variant["name"]
        dev = payload["dev_vs_baseline"].get(name)
        lines.append(
            f"| {name} | {', '.join(f'{k}={v}' for k, v in variant['changes'].items())} "
            f"| {_held_out_mean(payload, f'{name}:online'):.3f} | {_range(vs_rule[f'{name}:online'])} "
            f"| {_range(vs_rule[f'{name}:frozen'])} | {_range(dev) if dev else ''} |"
        )
    lines += ["", "## Per population (topics per study hour)", ""]
    names = payload["population_names"]
    lines += ["| Policy | " + " | ".join(names) + " |", "|---|" + "---|" * len(names)]
    for key, by_pop in payload["results"].items():
        lines.append(f"| {key} | " + " | ".join(f"{by_pop[n]['per_hour']:.3f}" for n in names) + " |")
    return "\n".join(lines) + "\n"


def summary_lines(payload: dict) -> list[str]:
    """At most 30 lines, for the terminal."""
    vs_rule = payload["held_out_vs_rule"]
    lines = [
        "Held-out populations, topics per study hour vs the mastery rule (mean [95% range]):",
        f"  {'mastery_rule':34s} {_held_out_mean(payload, 'mastery_rule'):.3f} per hour",
    ]
    for variant in payload["variants"]:
        key = f"{variant['name']}:online"
        lines.append(f"  {variant['name']:34s} {_range(vs_rule[key])}")
    lines += [
        f"Adopted on dev: {', '.join(payload['adopted'].values()) or 'none'}",
        f"Chosen: {payload['chosen']}. Against the rule on held-out: {payload['verdict']['result']} "
        f"({_range(payload['verdict']['vs_mastery_rule'])})",
    ]
    return lines[:30]
