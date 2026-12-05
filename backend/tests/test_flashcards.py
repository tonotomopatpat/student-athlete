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
