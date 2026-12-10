from datetime import date

import pytest

from app.ml import leitner


def test_knowing_a_card_moves_it_up_one_box_and_stops_at_the_top():
    assert leitner.next_box(None, knew=True) == 2
    assert leitner.next_box(2, knew=True) == 3
    assert leitner.next_box(leitner.TOP_BOX, knew=True) == leitner.TOP_BOX


def test_still_learning_sends_a_card_back_to_box_one():
    assert leitner.next_box(None, knew=False) == 1
    assert leitner.next_box(4, knew=False) == 1


def test_each_box_waits_twice_as_long():
    day = date(2026, 12, 10)
    assert [leitner.due_on(box, day) for box in range(1, 6)] == [
        date(2026, 12, 11), date(2026, 12, 12), date(2026, 12, 14), date(2026, 12, 18), date(2026, 12, 26),
    ]


@pytest.mark.parametrize("box", [0, 6])
def test_boxes_outside_the_range_are_rejected(box):
    with pytest.raises(ValueError):
        leitner.next_box(box, knew=True)
    with pytest.raises(ValueError):
        leitner.due_on(box, date(2026, 12, 10))
