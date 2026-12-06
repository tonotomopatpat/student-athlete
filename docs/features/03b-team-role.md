# 03b. Team role

Status: not started

Step 3b of the [feature list](README.md). Needed by 4, 5 and 6. Size S; database change: yes. Written Dec 5, 2026 as a short plan; it gets a full build plan here when it is picked.

**Why:** someone has to read requests and write news and guides. Today every account is the same.

**Work**
- `users.is_team` (yes or no).
- Set only from the terminal: `python -m app.cli make-team <email>`, which you run. No screen grants it.
- Team endpoints reject other accounts. A "Team" page appears only for team accounts.
- First thing on that page: the question reports from step 1.

**You decide:** which accounts become team accounts.

**Tests:** a normal student is refused on every team endpoint.

**Risk:** HIGH (permissions and database change; the migration comes with a way to undo it).
