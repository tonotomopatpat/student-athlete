"""Feature 8: the guess rate comes from each question's number of choices."""

import argparse

import pytest
from sqlalchemy import select

from app.cli import cmd_recalc_mastery
from app.ml import bkt
from app.models import Topic, TopicMastery, User
from app.services import assessment, content
from tests.test_api_flow import make_personal_topic


def add_questions(client, topic_id: int, choices: list[str], count: int = 5) -> None:
    for i in range(count):
        response = client.post(
            f"/api/topics/{topic_id}/questions",
            json={"text": f"Question {i} with {len(choices)} choices?", "choices": choices, "correct_index": 0},
        )
        assert response.status_code == 201, response.text


def answer_all_correctly(client, topic_id: int) -> dict:
    questions = client.get(f"/api/topics/{topic_id}/questions", params={"limit": 10}).json()
    assert isinstance(questions, list), questions
    answers = [{"question_id": q["id"], "chosen_index": 0} for q in questions]
    response = client.post("/api/assessments/submit", json={"topic_id": topic_id, "context": "self", "answers": answers})
    assert response.status_code == 200, response.text
    return response.json()


def test_true_false_answers_use_a_half_guess_rate(client, student, db):
    _, topic_id = make_personal_topic(client)
    add_questions(client, topic_id, ["True", "False"])
    result = answer_all_correctly(client, topic_id)
    params = content.topic_params(db.get(Topic, topic_id))
    assert result["mastery_after"] == pytest.approx(bkt.trace([True] * 5, params, guesses=[0.5] * 5)[-1])
    assert result["mastery_after"] < bkt.trace([True] * 5, params)[-1]


def test_replay_and_history_match_answering_live(client, student, db):
    _, topic_id = make_personal_topic(client)
    add_questions(client, topic_id, ["True", "False"], count=2)
    add_questions(client, topic_id, ["a", "b", "c", "d", "e"], count=3)
    result = answer_all_correctly(client, topic_id)
    replayed = assessment.replay_mastery(db, db.scalar(select(User)), db.get(Topic, topic_id))
    assert replayed.p_mastery == pytest.approx(result["mastery_after"])
    history = client.get(f"/api/progress/topics/{topic_id}").json()
    assert history["points"][-1]["mastery"] == pytest.approx(result["mastery_after"])


def test_recalc_mastery_dry_run_saves_nothing_and_yes_saves(client, student, db, capsys):
    _, topic_id = make_personal_topic(client)
    add_questions(client, topic_id, ["True", "False"])
    result = answer_all_correctly(client, topic_id)
    row = db.scalar(select(TopicMastery).where(TopicMastery.topic_id == topic_id))
    row.p_mastery = 0.9  # what an old 25% guess rate could have stored
    db.commit()

    cmd_recalc_mastery(argparse.Namespace(yes=False))
    assert "1 change" in capsys.readouterr().out
    db.expire_all()
    assert db.get(TopicMastery, row.id).p_mastery == 0.9

    cmd_recalc_mastery(argparse.Namespace(yes=True))
    db.expire_all()
    assert db.get(TopicMastery, row.id).p_mastery == pytest.approx(result["mastery_after"])
