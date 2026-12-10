from datetime import date, datetime, time

from fastapi.testclient import TestClient

from tests.conftest import make_client


def _cards(count: int = 2) -> list[dict]:
    return [{"term": f"Term {n}", "definition": f"Definition {n}"} for n in range(1, count + 1)]


def _create(client: TestClient, **fields) -> dict:
    response = client.post("/api/flashcard-sets", json={"title": "Anatomy", "cards": _cards(), **fields})
    assert response.status_code == 201, response.text
    return response.json()


def test_create_edit_and_delete_a_set(client, student):
    created = _create(client, cards=_cards(3))
    assert created["card_count"] == 3
    assert [card["term"] for card in created["cards"]] == ["Term 1", "Term 2", "Term 3"]

    updated = client.put(
        f"/api/flashcard-sets/{created['id']}",
        json={"title": "Anatomy 2", "cards": [{"term": "B", "definition": "2"}, {"term": "A", "definition": "1"}]},
    ).json()
    assert updated["title"] == "Anatomy 2"
    assert [card["term"] for card in updated["cards"]] == ["B", "A"]
    assert client.get("/api/flashcard-sets").json()[0]["card_count"] == 2

    assert client.delete(f"/api/flashcard-sets/{created['id']}").status_code == 204
    assert client.get("/api/flashcard-sets").json() == []


def test_a_set_needs_two_complete_cards(client, student):
    for cards in (_cards(1), [{"term": "A", "definition": "  "}, {"term": "B", "definition": "2"}]):
        response = client.post("/api/flashcard-sets", json={"title": "Short", "cards": cards})
        assert response.status_code == 422, response.text


def test_sets_are_private(client, student):
    created = _create(client)
    other = make_client("ben@example.com")
    assert other.get("/api/flashcard-sets").json() == []
    assert other.get(f"/api/flashcard-sets/{created['id']}").status_code == 404
    assert other.delete(f"/api/flashcard-sets/{created['id']}").status_code == 404


def test_a_set_can_link_only_a_visible_subject_and_survives_its_deletion(client, student):
    subject = client.post("/api/subjects", json={"name": "Biology"}).json()
    created = _create(client, subject_id=subject["id"])
    assert created["subject_name"] == "Biology"

    other = make_client("cara@example.com")
    response = other.post("/api/flashcard-sets", json={"title": "X", "subject_id": subject["id"], "cards": _cards()})
    assert response.status_code == 404

    assert client.delete(f"/api/subjects/{subject['id']}").status_code == 204
    kept = client.get(f"/api/flashcard-sets/{created['id']}").json()
    assert kept["subject_id"] is None and len(kept["cards"]) == 2


def test_categories_are_open_and_reuse_existing_spelling(client, student):
    first = client.post("/api/subjects", json={"name": "Fundamentals", "category": "  nursing "}).json()
    assert first["category"] == "Nursing"

    created = client.post("/api/subjects", json={"name": "Tides", "category": "Marine   Transportation"}).json()
    assert created["category"] == "Marine Transportation"
    again = client.post("/api/subjects", json={"name": "Ports", "category": "marine transportation"}).json()
    assert again["category"] == "Marine Transportation"
    assert "Marine Transportation" in client.get("/api/categories").json()

    changed = client.patch(f"/api/subjects/{created['id']}", json={"category": "Computer Science"})
    assert changed.json()["category"] == "Computer Science"

    other = make_client("dina@example.com")
    assert other.patch(f"/api/subjects/{created['id']}", json={"category": "Nursing"}).status_code in (403, 404)
    assert "Marine Transportation" not in other.get("/api/categories").json()


def test_sample_subjects_have_a_category(client, student, samples):
    assert {subject["category"] for subject in client.get("/api/subjects").json()} == {"General Education"}


def _at(monkeypatch, day: date | int) -> None:
    """Pretend it is noon on that day (a plain number means that day of December 2026)."""
    when = date(2026, 12, day) if isinstance(day, int) else day
    monkeypatch.setattr("app.api.flashcards.now_local", lambda: datetime.combine(when, time(12)))


def _review(client: TestClient, set_id: int, card_id: int, knew: bool) -> dict:
    response = client.post(f"/api/flashcard-sets/{set_id}/cards/{card_id}/review", json={"knew": knew})
    assert response.status_code == 200, response.text
    return response.json()


def test_new_cards_are_due_and_a_known_card_waits(client, student, monkeypatch):
    _at(monkeypatch, 10)
    created = _create(client, cards=_cards(3))
    first, second, _ = (card["id"] for card in created["cards"])
    assert created["due_count"] == 3 and created["next_due_on"] is None

    assert _review(client, created["id"], first, knew=True) == {"card_id": first, "box": 2, "due_on": "2026-12-12"}
    assert _review(client, created["id"], second, knew=False)["due_on"] == "2026-12-11"
    detail = client.get(f"/api/flashcard-sets/{created['id']}").json()
    assert detail["due_count"] == 1 and detail["next_due_on"] == "2026-12-11"
    assert client.get("/api/flashcard-sets").json()[0]["due_count"] == 1

    _at(monkeypatch, 11)
    assert client.get(f"/api/flashcard-sets/{created['id']}").json()["due_card_ids"] == [second, created["cards"][2]["id"]]
    _at(monkeypatch, 12)
    assert client.get(f"/api/flashcard-sets/{created['id']}").json()["due_count"] == 3


def test_a_card_known_each_time_comes_back_later_each_time(client, student, monkeypatch):
    created = _create(client)
    card = created["cards"][0]["id"]
    waits = []
    day = date(2026, 12, 1)
    for _ in range(5):
        _at(monkeypatch, day)
        due = date.fromisoformat(_review(client, created["id"], card, knew=True)["due_on"])
        waits.append((due - day).days)
        day = due
    assert waits == [2, 4, 8, 16, 16]


def test_editing_a_set_keeps_the_schedule_of_cards_it_keeps(client, student, monkeypatch):
    _at(monkeypatch, 10)
    created = _create(client, cards=_cards(3))
    kept, removed, _ = (card["id"] for card in created["cards"])
    _review(client, created["id"], kept, knew=True)
    _review(client, created["id"], removed, knew=True)

    updated = client.put(
        f"/api/flashcard-sets/{created['id']}",
        json={"title": "Anatomy", "cards": [
            {"id": kept, "term": "Term 1 (edited)", "definition": "Definition 1"},
            {"term": "New", "definition": "Card"},
        ]},
    ).json()
    assert updated["cards"][0]["id"] == kept
    assert updated["due_card_ids"] == [updated["cards"][1]["id"]]


def test_reviews_are_limited_to_your_own_cards(client, student):
    created = _create(client)
    card = created["cards"][0]["id"]
    other = make_client("other@example.com")
    assert other.post(f"/api/flashcard-sets/{created['id']}/cards/{card}/review", json={"knew": True}).status_code == 404
    second = _create(client, title="Other set")
    assert client.post(f"/api/flashcard-sets/{second['id']}/cards/{card}/review", json={"knew": True}).status_code == 404
