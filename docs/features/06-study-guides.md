# 06. Study guides

Status: planned Dec 10, 2026, waiting for approval. Not built.

Step 6 of the [feature list](README.md). Needs 3b. Size M; database change: yes.

## Decided (Dec 10, 2026)

- **The developers write them** (the team from 3b), one guide per topic of a premade subject. They are not generated: our model only writes questions, and AI APIs are not allowed.
- **A one-time job:** each guide is written once, before the pilot. There is no version history, draft and review steps, or comments. The team can still fix a mistake in a guide.

Students' own uploads and notes keep working as private material.

**Why it matters:** "Review material" and "Revisit" are recommended only when a topic has something to read. Uploads are private, so premade subjects have no shared reading today. A guide fills that gap.

## Important for the thesis

The recommender's state includes "this topic has something to read". A guide switches that on for its topic, so it changes what gets recommended. The Q-learning policy is frozen for the pilot (feature 3), so **all guides should be written before the pilot starts (about Feb 8, 2027)**, not added during it. Otherwise recommendations change partway through the pilot, and the results are harder to explain.

## 1. Database

Table `study_guides`:

| Column | Notes |
|---|---|
| `topic_id` | one guide per topic; deleted with the topic; premade subjects only |
| `body` | plain text, up to 10,000 characters; blank lines separate paragraphs, never HTML |
| `author_id` | the developer who wrote it; kept empty if that account is deleted |
| `created_at`, `updated_at` | |

Migration `0010_study_guides`, with a downgrade that drops the table.

## 2. Backend

| Endpoint | Who | Does |
|---|---|---|
| `GET /api/topics/{id}/guide` | anyone who can see the topic | The guide, or "not found" |
| `GET /api/team/guides` | team | Every premade topic, grouped by subject, with whether it has a guide |
| `PUT /api/team/guides/{topic_id}` | team | Write or fix the guide |
| `DELETE /api/team/guides/{topic_id}` | team | Remove it |

- `TopicOut` gets `has_guide`.
- The recommender counts a guide as something to read (`services/recommender.py`, where it counts materials), and the "Review material" activity shows the guide first, then the student's own materials.

## 3. Screens

- **Topic page:** a "Study guide" section above the student's own notes, when the topic has one.
- **Review activity:** the guide is shown as the reading.
- **Team page, Guides tab:** premade subjects and their topics with a guide or not, e.g. "Biology: 6 of 9 topics have a guide", and an editor for one topic's guide.

## 4. Checks

- A student with no uploads, on a topic with a guide, can get "Review material", and it opens the guide.
- Without a guide or uploads, "Review material" is never recommended (no change from today).
- Guides can't be added to a student's own subject.
- HTML in a guide is shown as text, not run.
- A student is refused on the team endpoints (covered by the 3b test).
- The recommender tests still pass; the migration test, the frontend checks, and a browser check.

## 5. Not code (your group)

Someone writes the guides and someone else checks them, starting with the subjects used in the pilot. This is the real work of this feature: about one page per topic.

## 6. After building (you)

Run card 16: back up and migrate to `0010`, then write the guides from the Team page before the pilot.

**Risk:** MEDIUM (changes what gets recommended).
