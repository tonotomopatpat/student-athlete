from dataclasses import dataclass
from collections.abc import Iterable, Sequence

MASTERY_THRESHOLD = 0.95


@dataclass(frozen=True)
class BKTParams:
    """Standard four-parameter Bayesian Knowledge Tracing model.

    p_l0: P(L0) prior probability the skill is already known
    p_t:  P(T)  probability of learning the skill after a practice opportunity
    p_g:  P(G)  probability of a correct answer when the skill is not known
          (the default; real answers use 1 / number of choices, see guess_rate)
    p_s:  P(S)  probability of an incorrect answer when the skill is known
    """

    p_l0: float = 0.20
    p_t: float = 0.15
    p_g: float = 0.25
    p_s: float = 0.10

    def __post_init__(self) -> None:
        for name in ("p_l0", "p_t", "p_g", "p_s"):
            value = getattr(self, name)
            if not 0.0 < value < 1.0:
                raise ValueError(f"{name} must be strictly between 0 and 1, got {value}")
        if self.p_g + self.p_s >= 1.0:
            raise ValueError("p_g + p_s must be < 1 so that a correct answer is evidence of knowledge")


def guess_rate(choice_count: int) -> float:
    """Chance that a student who does not know the skill picks the right choice blindly."""
    if choice_count < 2:
        raise ValueError(f"a question needs at least 2 choices, got {choice_count}")
    return 1.0 / choice_count


def update(p_known: float, correct: bool, params: BKTParams, p_g: float | None = None) -> float:
    """One BKT step: Bayesian evidence update followed by the learning transition.

    p_g is the guess rate for this answer's question; the topic's value is used when it is None.
    """
    guess = params.p_g if p_g is None else p_g
    if not 0.0 < guess < 1.0 - params.p_s:
        raise ValueError(f"guess rate {guess} must be above 0 and below 1 - p_s ({1.0 - params.p_s})")
    if correct:
        numerator = p_known * (1.0 - params.p_s)
        denominator = numerator + (1.0 - p_known) * guess
    else:
        numerator = p_known * params.p_s
        denominator = numerator + (1.0 - p_known) * (1.0 - guess)
    posterior = numerator / denominator
    return posterior + (1.0 - posterior) * params.p_t


def trace(
    responses: Iterable[bool],
    params: BKTParams,
    p_start: float | None = None,
    guesses: Sequence[float] | None = None,
) -> list[float]:
    """Mastery estimate after each response in order. guesses, if given, holds one guess rate per response."""
    outcomes = list(responses)
    per_answer: Sequence[float | None] = [None] * len(outcomes) if guesses is None else guesses
    if len(per_answer) != len(outcomes):
        raise ValueError(f"{len(outcomes)} responses but {len(per_answer)} guess rates")
    p = params.p_l0 if p_start is None else p_start
    estimates: list[float] = []
    for correct, guess in zip(outcomes, per_answer):
        p = update(p, correct, params, guess)
        estimates.append(p)
    return estimates


def predict_correct(p_known: float, params: BKTParams) -> float:
    return p_known * (1.0 - params.p_s) + (1.0 - p_known) * params.p_g


def is_mastered(p_known: float) -> bool:
    return p_known >= MASTERY_THRESHOLD
