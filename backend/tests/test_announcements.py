from sqlalchemy import func, select

from app.models import Notification
from tests.conftest import make_client
from tests.test_team import make_team


def post(client, **fields):
    return client.post("/api/team/announcements", json={"title": "Pilot starts Feb 8", **fields})


def alerts(db, announcement_id: int) -> int:
    key = f"announcement:{announcement_id}"
    return db.scalar(select(func.count()).select_from(Notification).where(Notification.event_key == key))


def test_team_posts_and_students_read_newest_first(client, student, db):
    make_team(db, "ana@example.com")
    first = post(client, body="Bring your phone.").json()
    second = post(client, title="Post-test on Friday", link="https://example.com/form").json()

    other = make_client("ben@example.com")
    listed = other.get("/api/announcements").json()
    assert [item["id"] for item in listed] == [second["id"], first["id"]]
    assert listed[1]["body"] == "Bring your phone."
    assert listed[0]["link"] == "https://example.com/form"
    assert post(other).status_code == 403


def test_only_https_links_are_accepted(client, student, db):
    make_team(db, "ana@example.com")
    for bad in ("http://example.com", "javascript:alert(1)", "example.com", "https://has space.com"):
        assert post(client, link=bad).status_code == 422, bad
    assert post(client, link="  ").json()["link"] is None


def test_notify_alerts_every_account_once(client, student, db):
    make_team(db, "ana@example.com")
    other = make_client("ben@example.com")
    quiet = post(client).json()
    loud = post(client, title="App down tonight", notify=True).json()
    assert alerts(db, quiet["id"]) == 0
    assert alerts(db, loud["id"]) == 2

    client.patch(f"/api/team/announcements/{loud['id']}", json={"title": "App down tonight, 10 to 11 pm"})
    assert alerts(db, loud["id"]) == 2
    titles = [n["title"] for n in other.get("/api/notifications").json()]
    assert titles.count("App down tonight") == 1


def test_edit_and_clear_link(client, student, db):
    make_team(db, "ana@example.com")
    item = post(client, link="https://example.com").json()
    edited = client.patch(f"/api/team/announcements/{item['id']}", json={"body": "<b>Now</b>"}).json()
    assert edited["body"] == "<b>Now</b>" and edited["link"] == "https://example.com"
    cleared = client.patch(f"/api/team/announcements/{item['id']}", json={"clear_link": True}).json()
    assert cleared["link"] is None
    assert client.patch("/api/team/announcements/999", json={"title": "x"}).status_code == 404


def test_delete_removes_its_alerts(client, student, db):
    make_team(db, "ana@example.com")
    item = post(client, notify=True).json()
    assert alerts(db, item["id"]) == 1
    assert client.delete(f"/api/team/announcements/{item['id']}").status_code == 204
    db.expire_all()
    assert alerts(db, item["id"]) == 0
    assert client.get("/api/announcements").json() == []


def test_signed_out_cannot_read(client):
    assert client.get("/api/announcements").status_code == 401
