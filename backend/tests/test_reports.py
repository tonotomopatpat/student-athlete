import argparse
import csv

from sqlalchemy import select

from app.cli import cmd_export_logs
from app.ml import bkt
from app.models import Question, Topic, User
from app.services import assessment, content
from tests.conftest import make_client
from tests.test_api_flow import answer_payload, finish_diagnostic, first_topic, make_personal_topic


def mixed_quiz(client, db, topic_id: int) -> dict:
    """A practice quiz answered right, wrong, right, wrong, right."""
    questions = client.get(f"/api/topics/{topic_id}/questions", params={"limit": 5}).json()
    answers = [answer_payload(db, [q], correct=i % 2 == 0)[0] for i, q in enumerate(questions)]
    response = client.post("/api/assessments/submit", json={"topic_id": topic_id, "context": "self", "answers": answers})
    assert response.status_code == 200, response.text
    return response.json()


def mastery_without(db, topic_id: int, result: dict, question_id: int) -> float:
    kept = [r for r in result["results"] if r["question_id"] != question_id]
    return bkt.trace(
        [r["correct"] for r in kept],
        content.topic_params(db.get(Topic, topic_id)),
        guesses=[bkt.guess_rate(len(db.get(Question, r["question_id"]).choices)) for r in kept],
    )[-1]


def report(client, question_id: int, reason: str = "wrong_answer") -> dict:
    response = client.post(f"/api/questions/{question_id}/report", json={"reason": reason})
    assert response.status_code == 200, response.text
    return response.json()


def own_questions(client, topic_id: int, count: int = 5) -> None:
    for i in range(count):
        client.post(
            f"/api/topics/{topic_id}/questions",
            json={"text": f"Question {i}?", "choices": ["yes", "no"], "correct_index": 0},
        )


def test_replay_with_nothing_reported_changes_nothing(client, student, samples, db):
    topic_id = first_topic(client)["topic"]["id"]
    result = mixed_quiz(client, db, topic_id)
    replayed = assessment.replay_mastery(db, db.scalar(select(User)), db.get(Topic, topic_id))
    assert replayed.p_mastery == result["mastery_after"]
    assert replayed.response_count == 5


def test_report_gives_the_mastery_without_that_question(client, student, samples, db):
    topic_id = first_topic(client)["topic"]["id"]
    result = mixed_quiz(client, db, topic_id)
    wrong = result["results"][1]["question_id"]
    expected = mastery_without(db, topic_id, result, wrong)
    assert expected > result["mastery_after"]
    assert report(client, wrong)["mastery"] == expected
    assert client.get(f"/api/topics/{topic_id}").json()["mastery"] == expected


def test_undo_restores_mastery_and_progress(client, student, samples, db):
    topic_id = first_topic(client)["topic"]["id"]
    done = finish_diagnostic(client, db, topic_id)
    question_id = done["results"][0]["question_id"]
    total = len(done["results"])

    def progress() -> tuple[int, int, list[float]]:
        row = client.get("/api/progress").json()[0]
        points = client.get(f"/api/progress/topics/{topic_id}").json()["points"]
        return row["responses"], row["correct"], [p["mastery"] for p in points]

    before = progress()
    reported = report(client, question_id)
    responses, correct, points = progress()
    assert (responses, correct, len(points)) == (total - 1, total - 1, total - 1)
    assert points[-1] == reported["mastery"]

    undone = client.delete(f"/api/questions/{question_id}/report")
    assert undone.json()["mastery"] == done["mastery_after"]
    assert progress() == before


def test_reported_question_is_not_asked_or_counted_for_that_student_only(client, student, samples, db):
    topic_id = first_topic(client)["topic"]["id"]
    count = client.get(f"/api/topics/{topic_id}").json()["question_count"]
    question_id = client.get(f"/api/topics/{topic_id}/questions").json()[0]["id"]
    report(client, question_id)
    assert client.get(f"/api/topics/{topic_id}").json()["question_count"] == count - 1
    asked = [q["id"] for q in client.get(f"/api/topics/{topic_id}/questions", params={"limit": 20}).json()]
    assert len(asked) == count - 1 and question_id not in asked
    other = make_client("cy@example.com")
    assert other.get(f"/api/topics/{topic_id}").json()["question_count"] == count


def test_reporting_every_answer_reopens_the_starting_quiz(client, student, samples, db):
    topic_id = first_topic(client)["topic"]["id"]
    answered = [r["question_id"] for r in finish_diagnostic(client, db, topic_id)["results"]]
    for question_id in answered:
        report(client, question_id)
    topic = client.get(f"/api/topics/{topic_id}").json()
    assert (topic["diagnostic_done"], topic["mastery"]) == (False, db.get(Topic, topic_id).p_l0)
    client.delete(f"/api/questions/{answered[0]}/report")
    assert client.get(f"/api/topics/{topic_id}").json()["diagnostic_done"] is True


def test_deleting_own_question_recalculates_mastery(client, student, db):
    _, topic_id = make_personal_topic(client)
    own_questions(client, topic_id)
    result = mixed_quiz(client, db, topic_id)
    wrong = result["results"][1]["question_id"]
    expected = mastery_without(db, topic_id, result, wrong)
    assert client.delete(f"/api/questions/{wrong}").status_code == 204
    assert client.get(f"/api/topics/{topic_id}").json()["mastery"] == expected


def test_report_list_permissions_and_validation(client, student):
    _, topic_id = make_personal_topic(client)
    own_questions(client, topic_id, count=1)
    question_id = client.get(f"/api/topics/{topic_id}/my-questions").json()[0]["id"]
    other = make_client("cy@example.com")
    assert other.post(f"/api/questions/{question_id}/report", json={"reason": "unclear"}).status_code == 404
    assert client.delete(f"/api/questions/{question_id}/report").status_code == 404
    assert client.post(f"/api/questions/{question_id}/report", json={"reason": "boring"}).status_code == 422
    report(client, question_id, "unclear")
    report(client, question_id, "not_in_lesson")
    assert client.get(f"/api/topics/{topic_id}/reported-questions").json() == [
        {"question_id": question_id, "text": "Question 0?", "reason": "not_in_lesson"}
    ]


def test_export_marks_reported_answers(client, student, samples, db, tmp_path):
    topic_id = first_topic(client)["topic"]["id"]
    question_id = finish_diagnostic(client, db, topic_id)["results"][0]["question_id"]
    client.post(f"/api/questions/{question_id}/report", json={"reason": "unclear", "note": "private words"})
    cmd_export_logs(argparse.Namespace(out=str(tmp_path)))
    with (tmp_path / "responses.csv").open() as handle:
        assert [row["reported"] for row in csv.DictReader(handle)].count("True") == 1
    exported = (tmp_path / "question_reports.csv").read_text()
    assert "unclear" in exported and "private words" not in exported
