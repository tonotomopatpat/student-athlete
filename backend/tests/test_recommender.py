"""Behavior checks for the recommender (feature 3, Part A).

Already covered in test_api_flow.py: starting quiz first, enrollment, an open activity is returned again,
fitting around commitments, skip penalty, privacy. Eligibility rules are covered in test_qlearning.py.
"""

import random
from datetime import timedelta

from sqlalchemy import func, select

from app.ml.qlearning import ACTIONS, ALPHA, GAMMA, compute_reward, prior_q
from app.models import QCell, Recommendation, TopicMastery, User
from app.services import recommender
from tests.conftest import FROZEN_NOW
from tests.test_api_flow import answer_payload, finish_diagnostic, first_topic, ready_student


def subject_topics(client) -> list[dict]:
    subject = first_topic(client)["subject"]
    return client.get(f"/api/subjects/{subject['id']}").json()["topics"]


def test_mastered_topics_are_never_recommended(client, student, samples, db):
    first = ready_student(client, db)
    row = db.scalar(select(TopicMastery).where(TopicMastery.topic_id == first))
    row.p_mastery = 0.97
    db.commit()
    for _ in range(5):
        recommendation = client.post("/api/recommendations/next").json()
        assert recommendation["topic_id"] != first
        client.post(f"/api/recommendations/{recommendation['id']}/skip")

    db.execute(TopicMastery.__table__.update().values(p_mastery=0.97))
    db.commit()
    response = client.post("/api/recommendations/next")
    assert response.status_code == 409 and response.json()["detail"]["code"] == "all_mastered"


def test_close_deadline_comes_before_an_equal_topic_without_one(client, student, samples, db):
    topics = subject_topics(client)[:2]
    for topic in topics:
        finish_diagnostic(client, db, topic["id"], correct=False)
    masteries = [client.get(f"/api/topics/{t['id']}").json()["mastery"] for t in topics]
    assert masteries[0] == masteries[1]  # equal, so without a deadline the first topic would win the tie
    client.post(
        "/api/requirements",
        json={"title": "Exam", "due_at": (FROZEN_NOW + timedelta(days=1)).isoformat(), "topic_id": topics[1]["id"]},
    )
    recommendation = client.post("/api/recommendations/next").json()
    assert recommendation["topic_id"] == topics[1]["id"]
    assert "deadline is very close" in recommendation["reason"]


def test_reading_is_never_suggested_without_anything_to_read(client, student, samples, db):
    ready_student(client, db)
    user = db.scalar(select(User))
    seen = set()
    for seed in range(40):
        recommendation = recommender.next_recommendation(db, user, rng=random.Random(seed))
        seen.add(recommendation.activity_type)
        recommender.skip(db, user, recommendation)
    assert seen and not seen & {"review_material", "revisit"}


def test_why_text_matches_the_state_it_was_chosen_in(client, student, samples, db):
    ready_student(client, db)
    shown = client.post("/api/recommendations/next").json()
    stored = db.get(Recommendation, shown["id"])
    mastery_word = recommender.MASTERY_LABEL[stored.state_key[1]]
    assert shown["reason"].startswith(f"Your mastery of this topic is {mastery_word}.")
    assert ("exploration step" in shown["reason"]) == stored.explored

    explored = Recommendation(state_key="m0-u2-t1-r0", explored=True)
    text = recommender.reason_text(explored)
    assert "is low." in text and "very close" in text and "exploration step" in text


def test_finishing_an_activity_updates_exactly_one_table_entry(client, student, samples, db):
    ready_student(client, db)
    shown = client.post("/api/recommendations/next").json()
    stored = db.get(Recommendation, shown["id"])
    prior = stored.q_value
    started = client.post(f"/api/recommendations/{shown['id']}/start").json()
    if started["questions"]:
        client.post(f"/api/recommendations/{shown['id']}/submit",
                    json={"answers": answer_payload(db, started["questions"], True)})
    else:
        client.post(f"/api/recommendations/{shown['id']}/complete")

    db.refresh(stored)
    assert db.scalar(select(func.sum(QCell.visits))) == 1
    cell = db.get(QCell, (stored.state_key, stored.activity_type))
    assert cell.q_value == stored.q_value_after
    assert stored.reward == compute_reward(stored.mastery_before, stored.mastery_after, skipped=False)
    # Q-learning step: new = prior + ALPHA * (reward + GAMMA * best next value - prior).
    # The table was empty, so the best next value is one of the starting values of the next state.
    best_next = ((prior + (cell.q_value - prior) / ALPHA) - stored.reward) / GAMMA
    assert any(abs(best_next - prior_q(stored.next_state_key, a)) < 1e-9 for a in ACTIONS)
