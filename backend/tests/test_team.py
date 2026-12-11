import argparse
import re

import pytest
from sqlalchemy import select

from app.cli import cmd_make_team
from app.main import create_app
from app.models import Question, User
from tests.conftest import make_client
from tests.test_api_flow import first_topic
from tests.test_reports import own_questions, report


def team_routes() -> list[tuple[str, str]]:
    """Every /api/team endpoint, with path parameters filled in, so new team endpoints are tested too."""
    routes = []
    for path, operations in create_app().openapi()["paths"].items():
        if path.startswith("/api/team"):
            routes.extend((method.upper(), re.sub(r"\{[^}]+\}", "1", path)) for method in operations)
    return routes


def make_team(db, email: str) -> None:
    db.scalar(select(User).where(User.email == email)).is_team = True
    db.commit()


def test_there_are_team_routes():
    assert ("GET", "/api/team/reports") in team_routes()


@pytest.mark.parametrize("method,path", team_routes())
def test_a_student_is_refused_on_every_team_endpoint(client, student, method, path):
    response = client.request(method, path, json={})
    assert response.status_code == 403, response.text
    assert response.json()["detail"]["code"] == "team_only"


@pytest.mark.parametrize("method,path", team_routes())
def test_signed_out_is_refused_on_every_team_endpoint(client, method, path):
    assert client.request(method, path, json={}).status_code == 401


def test_me_says_whether_the_account_is_team(client, student, db):
    assert client.get("/api/auth/me").json()["is_team"] is False
    make_team(db, "ana@example.com")
    assert client.get("/api/auth/me").json()["is_team"] is True


def test_team_sees_reports_grouped_per_question_without_who(client, student, samples, db):
    topic_id = first_topic(client)["topic"]["id"]
    questions = client.get(f"/api/topics/{topic_id}/questions", params={"limit": 2}).json()
    twice, once = questions[0]["id"], questions[1]["id"]
    client.post(f"/api/questions/{twice}/report", json={"reason": "wrong_answer", "note": "Answer key says B."})
    report(client, once, "unclear")

    other = make_client("ben@example.com")
    first_topic(other)
    report(other, twice, "unclear")

    # A student's own question is private: the team must not see it even when reported.
    personal = other.post("/api/subjects", json={"name": "My notes"}).json()
    personal_topic = other.post(f"/api/subjects/{personal['id']}/topics", json={"name": "Mine"}).json()
    own_questions(other, personal_topic["id"])
    private = db.scalar(select(Question.id).where(Question.owner_id.is_not(None)))
    report(other, private)

    make_team(db, "ana@example.com")
    response = client.get("/api/team/reports")
    assert response.status_code == 200, response.text
    rows = response.json()
    assert [row["question_id"] for row in rows] == [twice, once]
    assert rows[0]["report_count"] == 2
    assert rows[0]["reasons"] == {"wrong_answer": 1, "unclear": 1, "not_in_lesson": 0}
    assert rows[0]["notes"] == ["Answer key says B."]
    assert rows[1]["report_count"] == 1
    for secret in ("ana@example.com", "ben@example.com", "Ana Reyes", "Other Student", "user_id"):
        assert secret not in response.text


def test_make_team_grants_and_removes(client, student, db, capsys):
    cmd_make_team(argparse.Namespace(email=" ANA@example.com ", remove=False))
    assert "ana@example.com is now on the team" in capsys.readouterr().out
    db.expire_all()
    assert db.scalar(select(User.is_team).where(User.email == "ana@example.com")) is True

    cmd_make_team(argparse.Namespace(email="ana@example.com", remove=True))
    db.expire_all()
    assert db.scalar(select(User.is_team).where(User.email == "ana@example.com")) is False


def test_make_team_with_an_unknown_email_changes_nothing(client, student, db, capsys):
    with pytest.raises(SystemExit) as exit_info:
        cmd_make_team(argparse.Namespace(email="nobody@example.com", remove=False))
    assert exit_info.value.code == 1
    assert "No account" in capsys.readouterr().err
    assert db.scalars(select(User).where(User.is_team)).all() == []
