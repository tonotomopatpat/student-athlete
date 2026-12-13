import logging
import re
from datetime import timedelta

from app.core.clock import freeze_now
from app.models import AuthToken, Material, Subject, User
from app.services.materials import stored_path
from tests.conftest import FROZEN_NOW, make_client, register
from tests.test_ingest_api import create_subject, upload

PASSWORD = "correct-horse-1"


def ask_for_link(client, caplog, email: str = "ana@example.com") -> str:
    caplog.clear()
    with caplog.at_level(logging.WARNING, logger="app.core.mailer"):
        response = client.post("/api/auth/forgot", json={"email": email})
    assert response.status_code == 202
    found = re.search(r"reset-password\?token=(\S+)", caplog.text)
    return found.group(1) if found else ""


def test_forgot_answers_the_same_for_unknown_email(client, student, caplog):
    known = client.post("/api/auth/forgot", json={"email": "ana@example.com"}).json()
    assert ask_for_link(client, caplog, "nobody@example.com") == ""
    unknown = client.post("/api/auth/forgot", json={"email": "nobody@example.com"}).json()
    assert known == unknown


def test_reset_sets_password_signs_in_and_signs_out_old_cookies(client, student, caplog):
    old_device = make_client("other@example.com")
    old_device.post("/api/auth/login", json={"email": "ana@example.com", "password": PASSWORD})
    assert old_device.get("/api/auth/me").json()["email"] == "ana@example.com"

    token = ask_for_link(client, caplog)
    client.post("/api/auth/logout")
    reset = client.post("/api/auth/reset", json={"token": token, "password": "new-password-2"})
    assert reset.status_code == 200, reset.text
    assert client.get("/api/auth/me").status_code == 200
    assert old_device.get("/api/auth/me").status_code == 401
    assert client.post("/api/auth/login", json={"email": "ana@example.com", "password": "new-password-2"}).status_code == 200


def test_reset_link_works_once_and_expires(client, student, caplog, db):
    token = ask_for_link(client, caplog)
    assert client.post("/api/auth/reset", json={"token": token, "password": "new-password-2"}).status_code == 200
    assert client.post("/api/auth/reset", json={"token": token, "password": "new-password-3"}).status_code == 400

    late = ask_for_link(client, caplog)
    freeze_now(FROZEN_NOW + timedelta(minutes=31))
    assert client.post("/api/auth/reset", json={"token": late, "password": "new-password-4"}).status_code == 400
    assert client.post("/api/auth/reset", json={"token": "x" * 43, "password": "new-password-4"}).status_code == 400
    # Only hashes are stored.
    assert all(row.token_hash != token for row in db.query(AuthToken).all())


def test_a_newer_link_replaces_the_older_one(client, student, caplog):
    first = ask_for_link(client, caplog)
    second = ask_for_link(client, caplog)
    assert client.post("/api/auth/reset", json={"token": first, "password": "new-password-2"}).status_code == 400
    assert client.post("/api/auth/reset", json={"token": second, "password": "new-password-2"}).status_code == 200


def test_forgot_is_rate_limited(client, student):
    codes = [client.post("/api/auth/forgot", json={"email": "ana@example.com"}).status_code for _ in range(6)]
    assert codes[:5] == [202] * 5 and codes[5] == 429


def test_change_password(client, student):
    wrong = client.post("/api/auth/change-password", json={"current_password": "nope", "new_password": "new-password-2"})
    assert wrong.status_code == 400
    other = make_client("other@example.com")
    other.post("/api/auth/login", json={"email": "ana@example.com", "password": PASSWORD})
    ok = client.post("/api/auth/change-password", json={"current_password": PASSWORD, "new_password": "new-password-2"})
    assert ok.status_code == 204
    assert client.get("/api/auth/me").status_code == 200
    assert other.get("/api/auth/me").status_code == 401


def test_export_holds_only_my_data(client, student):
    client.post("/api/subjects", json={"name": "My notes"})
    other = make_client("other@example.com")
    other.post("/api/subjects", json={"name": "Their notes"})
    response = client.get("/api/auth/me/export")
    assert response.status_code == 200
    assert "attachment" in response.headers["content-disposition"]
    data = response.json()
    assert data["profile"]["email"] == "ana@example.com" and "password_hash" not in data["profile"]
    assert [s["name"] for s in data["subjects"]] == ["My notes"]


def test_delete_account_removes_rows_and_files(client, student, db, samples):
    subject = create_subject(client, ["Cells"])
    material = upload(client, subject["id"], "lesson.txt", b"Cells are small.").json()
    stored = db.get(Material, material["id"]).stored_name
    assert stored_path(stored).exists()
    other = make_client("other@example.com")
    premade = db.query(Subject).filter(Subject.owner_id.is_(None)).count()

    assert client.post("/api/auth/delete-account", json={"password": "nope"}).status_code == 400
    assert client.post("/api/auth/delete-account", json={"password": PASSWORD}).status_code == 204
    db.expire_all()
    assert db.query(User).filter(User.email == "ana@example.com").count() == 0
    assert db.get(Material, material["id"]) is None and not stored_path(stored).exists()
    assert db.query(Subject).filter(Subject.owner_id.is_(None)).count() == premade
    assert other.get("/api/auth/me").status_code == 200
    assert client.get("/api/auth/me").status_code == 401
    register(client)  # the email can be used again
