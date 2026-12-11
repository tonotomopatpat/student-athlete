from sqlalchemy import select

from app.models import Notification, Subject, User
from tests.conftest import make_client


def premade_subject(db) -> Subject:
    return db.scalar(select(Subject).where(Subject.owner_id.is_(None)).order_by(Subject.id))


def ask(client, name: str, kind: str = "subject", subject_id: int | None = None, status: int = 201) -> dict:
    response = client.post("/api/requests", json={"kind": kind, "name": name, "subject_id": subject_id})
    assert response.status_code == status, response.text
    return response.json()


def team_client(db):
    team = make_client("dev@example.com")
    db.scalar(select(User).where(User.email == "dev@example.com")).is_team = True
    db.commit()
    return team


def test_the_same_name_in_other_spacing_or_capitals_joins_one_request(client, student):
    first = ask(client, "Physics 2")
    other = make_client("ben@example.com")
    joined = ask(other, "  physics   2 ")
    assert joined["id"] == first["id"]
    assert joined["student_count"] == 2
    assert joined["name"] == "Physics 2"


def test_a_student_counts_once(client, student):
    ask(client, "Physics 2")
    assert ask(client, "PHYSICS 2", status=409)["detail"]["code"] == "already_requested"


def test_at_most_ten_waiting_requests_per_student(client, student):
    for i in range(10):
        ask(client, f"Subject number {i}")
    assert ask(client, "One too many", status=409)["detail"]["code"] == "too_many_requests"


def test_things_already_in_the_app_cannot_be_requested(client, student, samples, db):
    subject = premade_subject(db)
    assert ask(client, subject.name.upper(), status=409)["detail"]["code"] == "subject_exists"
    topic = client.get(f"/api/subjects/{subject.id}").json()["topics"][0]["name"]
    assert ask(client, topic, "topic", subject.id, status=409)["detail"]["code"] == "topic_exists"


def test_topics_can_only_be_requested_for_premade_subjects(client, student):
    own = client.post("/api/subjects", json={"name": "My notes"}).json()
    ask(client, "Vectors", "topic", own["id"], status=404)
    ask(client, "Vectors", "topic", None, status=422)
    ask(client, "Physics 2", "subject", own["id"], status=422)


def test_suggestions_show_counts_and_whether_it_is_mine(client, student, samples, db):
    subject = premade_subject(db)
    other = make_client("ben@example.com")
    ask(other, "Physics 2")
    ask(other, "Vectors", "topic", subject.id)
    found = client.get("/api/requests/search", params={"kind": "subject", "q": "phys"}).json()
    assert [(s["name"], s["student_count"], s["mine"]) for s in found] == [("Physics 2", 1, False)]
    ask(client, "Physics 2")
    found = client.get("/api/requests/search", params={"kind": "subject", "q": "PHYSICS"}).json()
    assert [(s["student_count"], s["mine"]) for s in found] == [(2, True)]
    topics = client.get("/api/requests/search", params={"kind": "topic", "subject_id": subject.id, "q": "vec"}).json()
    assert [t["name"] for t in topics] == ["Vectors"]
    assert client.get("/api/requests/search", params={"kind": "subject", "q": "vec"}).json() == []


def test_team_sees_one_row_per_request_ranked_and_grouped(client, student, samples, db):
    subjects = db.scalars(select(Subject).where(Subject.owner_id.is_(None)).order_by(Subject.id)).all()
    others = [make_client(f"s{i}@example.com") for i in range(3)]
    ask(client, "Chemistry")
    for c in others:
        ask(c, "Physics 2")
    ask(others[0], "Chemistry")
    ask(client, "Logic", "topic", subjects[0].id)
    for c in others:
        ask(c, "Fractals", "topic", subjects[1].id)
    ask(others[0], "Graphs", "topic", subjects[1].id)

    response = team_client(db).get("/api/team/requests", params={"status": "open"})
    assert response.status_code == 200, response.text
    body = response.json()
    assert [(r["name"], r["student_count"]) for r in body["subjects"]] == [("Physics 2", 3), ("Chemistry", 2)]
    assert [(g["subject_id"], g["student_count"]) for g in body["topics"]] == [(subjects[1].id, 4), (subjects[0].id, 1)]
    assert [r["name"] for r in body["topics"][0]["requests"]] == ["Fractals", "Graphs"]
    assert "@example.com" not in response.text and "user_id" not in response.text


def test_a_status_change_alerts_everyone_who_asked_once(client, student, db):
    request = ask(client, "Physics 2")
    other = make_client("ben@example.com")
    ask(other, "Physics 2")
    team = team_client(db)

    def alerts() -> list[Notification]:
        db.expire_all()
        return db.scalars(select(Notification).where(Notification.kind == "request")).all()

    patch = {"status": "added", "team_note": "Enroll before the pilot."}
    assert team.patch(f"/api/team/requests/{request['id']}", json=patch).status_code == 200
    assert len(alerts()) == 2
    assert "Team note: Enroll before the pilot." in alerts()[0].body
    team.patch(f"/api/team/requests/{request['id']}", json={**patch, "team_note": "Fixed a typo."})
    assert len(alerts()) == 2

    mine = client.get("/api/requests/mine").json()
    assert (mine[0]["status"], mine[0]["team_note"], mine[0]["student_count"]) == ("added", "Fixed a typo.", 2)
    assert ask(make_client("cy@example.com"), "physics 2", status=409)["detail"]["code"] == "request_decided"


def test_withdrawing_lowers_the_count_and_the_last_one_removes_it(client, student, db):
    request = ask(client, "Physics 2")
    other = make_client("ben@example.com")
    ask(other, "Physics 2")
    assert client.delete(f"/api/requests/{request['id']}/vote").status_code == 204
    assert other.get("/api/requests/mine").json()[0]["student_count"] == 1
    assert client.get("/api/requests/mine").json() == []
    assert other.delete(f"/api/requests/{request['id']}/vote").status_code == 204
    assert team_client(db).get("/api/team/requests").json()["subjects"] == []
    assert client.delete(f"/api/requests/{request['id']}/vote").status_code == 404


def test_a_decided_request_cannot_be_withdrawn(client, student, db):
    request = ask(client, "Physics 2")
    team_client(db).patch(f"/api/team/requests/{request['id']}", json={"status": "declined"})
    assert client.delete(f"/api/requests/{request['id']}/vote").status_code == 409
