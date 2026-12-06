# 09. Flashcard review schedule

Status: not started

Step 9 of the [feature list](README.md). Size M; database change: yes. Written Dec 6, 2026 as a short plan, after comparing with OpenTutor (which schedules flashcards with FSRS).

**Why:** today flashcard study is a shuffle with "I knew it" and "Study again", and nothing is saved. A student cannot tell which cards are due. Spaced repetition shows each card again just before it is likely to be forgotten, which matters for athletes with long gaps during competition. Flashcards do not change mastery (BKT), so this does not touch the thesis's main measures.

**What the student gets**
- Each set shows "N cards due".
- "Study due cards" shows only those; each answer schedules the card's next review.
- The same two buttons as today. FSRS normally has 4 grades (again, hard, good, easy); the two buttons map to "again" and "good".

**Work**
- Table `flashcard_reviews`: card, student, grade, date, plus per card its stability, difficulty and next due date.
- FSRS update written by us in `app/ml/` (a few formulas, no library), with tests against worked examples from its paper.
- Endpoints: record a review, list due cards for a set.
- Study screen: a due-only mode next to the current shuffle.

**Side effects**
- Copying a set (step 7) starts the copy with no history.
- A deleted card deletes its reviews.

**Tests:** a card answered "good" comes back later each time; "again" brings it back soon; another student's reviews are separate.

**You decide:**
- **Which numbers FSRS starts from.** Its formulas use about 19 fixed numbers that the FSRS project fitted on millions of Anki reviews. That is published fitted data, not a downloaded model, but our rules forbid pretrained weights, so ask your adviser first. The alternative is a simple Leitner box system (each correct answer moves the card to a box with a longer wait), which needs no outside numbers.
- Build it before the pilot or after.

**Done when:** a student studies due cards, and tomorrow the set shows only the cards that are due again.

**Risk:** MEDIUM (new table; mastery is not affected).
