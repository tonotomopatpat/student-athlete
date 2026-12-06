# 02. Edit subjects and topics

Status: done (built Dec 5, 2026)

Written and built Dec 5, 2026. This is step 2 of the [feature list](README.md).

## What the student gets

For subjects they created (not premade ones):

- **Edit subject:** change the name and description. The category can already be changed and stays where it is.
- **Edit topics:** rename, move up or down, and delete topics.

Premade subjects stay read-only for students. Mastery, answers, notes and questions stay with a renamed or moved topic.

## No database change

Topics already have a `position` column, so this needs no migration and no run card. Your server reloads the code on its own.

## 1. API (`backend/app/api/catalog.py`, `schemas.py`)

| Endpoint | Change |
|---|---|
| `PATCH /subjects/{id}` | Also accepts `name` and `description`. Only the fields sent change, so the current category form keeps working. A name another of your subjects already has is refused, ignoring capital letters. |
| `PATCH /topics/{id}` (new) | Renames a topic. A name another topic in the subject already has is refused; changing only the capital letters of the same topic is allowed. Lesson sections that were sorted automatically are sorted again, as when adding a topic. Sections you placed yourself stay. |
| `PUT /subjects/{id}/topics/order` (new) | Takes the full list of topic ids in the new order and numbers them 1, 2, 3. Refused if an id is missing, repeated or from another subject. |
| `DELETE /topics/{id}` | Already exists; only the screen is missing. |

All of them answer "not found" for premade subjects and other students' subjects, like delete does today.

## 2. Screens (`frontend/src/pages/SubjectPage.tsx`)

- **"Edit" button** in the subject header, next to Delete, only on your own subjects. It opens a dialog with name and description.
- **"Edit topics" button** beside the "What you'll learn" heading, only on your own subjects. It switches the topic list into edit mode:
  - each row shows the topic name and buttons **Rename**, **Move up**, **Move down** and **Delete**;
  - Rename turns the name into a text box with Save and Cancel;
  - Delete asks first: "This removes the topic, the questions you added to it and your mastery for it. Notes in it stay in the subject.";
  - **Done** leaves edit mode.
- Buttons, not dragging, so it works the same on phones. Each button has a label that names the topic, for screen readers. After a move, keyboard focus stays on the moved topic.
- New helper `moveItem(ids, index, step)` in `lib/topics.ts`, with a small test.

## 3. Checks

New tests in `backend/tests/test_api_flow.py`:

- Rename a subject and a topic; the topic keeps its mastery and answers.
- Duplicate names are refused; changing only capital letters is allowed.
- Reorder: the new order shows on the subject page; a missing, repeated or foreign id is refused.
- Another student, and premade subjects, get "not found" on every edit.
- The existing category form still works with only `category` sent.

Also `npx tsc -b`, `npx vitest run`, and a browser check on a scratch database at laptop and phone width: create a subject, add three topics, rename one, move one, delete one, edit the subject name.

## Cases to know

- Deleting a topic also removes any suggested activity for it and its scheduled study block.
- The order affects what "Continue studying" picks when topics are tied, and the numbering on the course page. It does not change mastery or recommendations.
- Premade topics cannot be renamed by anyone yet. If the team wants that later, `seed-samples` must change first, because it finds topics by name and would add the old name back.

## Risk

LOW: no database change, and only the student's own subjects can be edited.

## Done when

On your own subject, a rename, a reorder and a delete all survive a page reload, and the renamed topic still shows the same mastery.
