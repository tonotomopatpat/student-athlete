"""Leitner boxes for flashcard review.

Each card a student reviews sits in one of five boxes. "I knew it" moves it up a box, so it waits longer
before coming back; "Still learning" sends it back to box 1. Flashcards never change mastery (BKT): this
only decides which cards are due.
"""

from datetime import date, timedelta

INTERVAL_DAYS = (1, 2, 4, 8, 16)
TOP_BOX = len(INTERVAL_DAYS)


def next_box(box: int | None, knew: bool) -> int:
    """Box after an answer. A card never reviewed counts as box 1."""
    current = 1 if box is None else box
    if not 1 <= current <= TOP_BOX:
        raise ValueError(f"box must be between 1 and {TOP_BOX}, got {current}")
    return min(current + 1, TOP_BOX) if knew else 1


def due_on(box: int, reviewed_on: date) -> date:
    """The day a card in this box comes back. Whole days, so a card due tomorrow is due all of tomorrow."""
    if not 1 <= box <= TOP_BOX:
        raise ValueError(f"box must be between 1 and {TOP_BOX}, got {box}")
    return reviewed_on + timedelta(days=INTERVAL_DAYS[box - 1])
