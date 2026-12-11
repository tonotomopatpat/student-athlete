from datetime import datetime

from sqlalchemy import select

from app.models import Recommendation, User
from tests.conftest import make_client
from tests.test_api_flow import first_topic


def add(db, email: str, topic_id: int, activity: str, status: str, completed_at: datetime | None) -> None:
    user_id = db.scalar(select(User.id).where(User.email == email))
    db.add(
        Recommendation(
            user_id=user_id, topic_id=topic_id, activity_type=activity, state_key="s", q_value=0.0, epsilon=0.0,
            policy="q_learning", available_minutes=60.0, status=status, completed_at=completed_at,
        )
    )
    db.commit()


def test_only_finished_activities_in_range_count(client, student, samples, db):
    topic_id = first_topic(client)["topic"]["id"]
    add(db, "ana@example.com", topic_id, "practice", "completed", datetime(2026, 12, 3, 18, 0))
    add(db, "ana@example.com", topic_id, "quiz", "completed", datetime(2026, 12, 9, 7, 30))
    add(db, "ana@example.com", topic_id, "revisit", "skipped", datetime(2026, 12, 9, 8, 0))
    add(db, "ana@example.com", topic_id, "practice", "pending", None)
    add(db, "ana@example.com", topic_id, "practice", "completed", datetime(2026, 10, 1, 9, 0))
    other = make_client("ben@example.com")
    add(db, "ben@example.com", topic_id, "practice", "completed", datetime(2026, 12, 4, 9, 0))

    rows = client.get("/api/progress/study-done", params={"start": "2026-11-15T00:00:00", "end": "2026-12-13T00:00:00"})
    assert rows.status_code == 200
    assert [(r["completed_at"][:16], r["minutes"]) for r in rows.json()] == [("2026-12-03T18:00", 20), ("2026-12-09T07:30", 25)]
    assert len(other.get("/api/progress/study-done", params={"start": "2026-12-01T00:00:00", "end": "2026-12-10T00:00:00"}).json()) == 1


def test_range_is_checked(client, student):
    bad = [("2026-12-10T00:00:00", "2026-12-01T00:00:00"), ("2026-01-01T00:00:00", "2026-12-01T00:00:00")]
    for start, end in bad:
        assert client.get("/api/progress/study-done", params={"start": start, "end": end}).status_code == 400
    assert client.get("/api/progress/study-done").status_code == 422
