# 06. Study guides

Status: not started

Step 6 of the [feature list](README.md). Needs 3b. Size M; database change: yes. Written Dec 5, 2026 as a short plan; it gets a full build plan here when it is picked.

**Recommended:** short guides written by the team, one per topic of a premade subject. They are not generated: our model only writes questions, and AI APIs are not allowed. Students' own uploads and notes keep working as private material.

**Why it matters:** "Review material" and "Revisit" are recommended only when a topic has something to read. Uploads are private, so premade subjects have no shared reading today. A guide fills that gap.

**Work**
- Table `study_guides` (topic, title, text, author, last update).
- Guide shown on the topic page and in the review activity; only the team can edit.
- The recommender counts a guide as material.

**Not code:** someone has to write the guides and someone else check them. Start with the subjects used in the pilot.

**You decide:** which subjects get guides first.

**Done when:** a student with no uploads gets a "Review material" recommendation that opens the guide.

**Risk:** MEDIUM (changes what gets recommended).
