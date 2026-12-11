# 04. Request a subject or topic

Status: built Dec 10, 2026. [Run card 14](../runbook/14-app-database-0008.md) (migration `0008_content_requests`) run Dec 10, 2026 (backup `data/sideline-before-0008.db`).

Step 4 of the [feature list](README.md). Needs 3b. Size M (was S: grouping and counting added); database change: yes.

## Decided (Dec 10, 2026)

- **The developers handle requests** (the team from 3b).
- **One request per subject or topic, not per student.** If 100 students ask for the same subject, the team sees one row that says "100 students", not 100 rows. The most-requested items come first, so the team works on what most students need.

Students can still create their own subject right away. Requests are for premade subjects, which everyone can use.

## How the grouping works

A request is a **thing** ("Subject: Physics 2", or "Topic: Vectors in General Physics"), and students **add their name to it**:

1. A student types "Physics 2". While typing, the app shows matching open requests: "Physics 2, requested by 14 students. **Add my request**".
2. If they pick it, their request is added to the existing one (the count goes to 15).
3. If they type a new name, a new request starts with a count of 1.
4. Names that differ only in capitals or spaces ("physics  2", "Physics 2") are joined automatically. Different spellings ("Physics II") are not; the suggestion list in step 1 is what keeps those down.

A student can add their name to a request only once, and to at most 10 open requests.

## 1. Database

| Table | Columns |
|---|---|
| `content_requests` | `kind` (subject or topic), `name`, `name_key` (lower case, single spaces; used for joining), `subject_id` (for topic requests: the premade subject; empty for subject requests), `status` (open, planned, added, declined), `team_note`, `created_at`, `updated_at`. One request per kind, subject and `name_key`. |
| `content_request_votes` | `request_id`, `user_id`, `created_at`. One per student per request; deleted with the student or the request. |

Migration `0008_content_requests`, with a downgrade that drops both tables.

## 2. Backend

Student:

| Endpoint | Does |
|---|---|
| `GET /api/requests/search?kind=&subject_id=&q=` | Open requests whose name matches, with their counts (for the suggestions) |
| `POST /api/requests` (kind, name, subject_id) | Joins the matching request or starts a new one; adds the student's name |
| `GET /api/requests/mine` | The student's requests: name, status, count, team note |
| `DELETE /api/requests/{id}/vote` | Withdraws the student's name while the request is open; a request with no names left is removed |

Team (`TeamUser`):

| Endpoint | Does |
|---|---|
| `GET /api/team/requests?status=` | Subject requests ranked by count; topic requests grouped under their subject, with subjects ranked by their total topic requests and topics ranked by count within. Ties go to the oldest. |
| `PATCH /api/team/requests/{id}` (status, team_note) | Changes the status and note |

When the status changes, **everyone who asked** gets an alert through the existing notifications, e.g. "Physics 2 was added. Enroll from Subjects." One alert per student per status change.

## 3. Screens

- Subjects page: a **Request a subject** button. A premade subject's page: **Request a topic**. Both open a dialog with a name box and the live suggestions.
- A **My requests** list (on the Subjects page, shown only when the student has requests): name, status, how many students asked, the team's note, and Withdraw while it's open.
- Team page, **Requests** tab: the ranked list from step 2, filtered by status (open by default). Each row: name, count, age, status menu and note box.

## 4. Checks

- Two students requesting "Physics 2" and "physics  2" give one request with a count of 2.
- The same student can't count twice; the 11th open request is refused.
- Topic requests group under the right subject; the order is by count, then age.
- A status change alerts every student who asked, once.
- Withdrawing lowers the count; the last withdrawal removes the request.
- A student is refused on the team endpoints (covered by the 3b test).
- The migration test, the frontend checks, and a browser check on a scratch database with several accounts.

## 5. After building (you)

Run card 14: back up and migrate to `0008`. Content is still added with the existing `import-questions` command; then mark the request "added".

**Not in this plan:** the team merging two spellings into one request. If students' spellings split requests often in the pilot, it can be added later.

**Risk:** MEDIUM.

## As built (Dec 10, 2026)

- **One unique key instead of three columns.** Databases treat two empty `subject_id` values as different, so a unique rule on (kind, subject, name) would not stop duplicate subject requests. Each request has a `request_key` instead, like `subject:physics 2` or `topic:3:vectors`, and that column is unique.
- **"Open" for the limit of 10 means not decided yet:** open or planned. Planned requests can still be joined and withdrawn; added and declined ones can't.
- **Already in the app:** asking for a premade subject or a topic that already exists is refused with a message that says so.
- **A decided request can't be asked again:** joining an added or declined request is refused ("The team already marked this request …").
- **Alerts:** one per student per status (open is never alerted). Changing only the note doesn't alert again.
- **Team page:** switch buttons for Reports and Requests (kept in the address, `?show=requests`), and buttons to filter requests by status.
- Files: `app/services/requests.py`, `app/api/requests.py`, two endpoints in `app/api/team.py`, models `ContentRequest` and `ContentRequestVote`, migration `0008_content_requests.py`, `tests/test_requests.py`; `frontend/src/lib/requests.ts`, `components/RequestDialog.tsx`, `components/MyRequests.tsx`, and the Requests section in `pages/TeamPage.tsx`.
