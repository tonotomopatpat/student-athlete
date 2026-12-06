# 04. Request a subject or topic

Status: not started

Step 4 of the [feature list](README.md). Needs 3b. Size S; database change: yes. Written Dec 5, 2026 as a short plan; it gets a full build plan here when it is picked.

**What the student gets**
- "Request a subject" on Subjects, "Request a topic" on a premade course page.
- A list of their requests with a status: open, planned, added, declined.
- An alert when the status changes (existing notifications).

Students can still create their own subject right away. Requests are for premade ones.

**What the team gets:** the list of requests, a status and a short note for each. Content is still added with the existing `import-questions` command.

**Work:** table `content_requests`; endpoints to create and list your own, and for the team to list and update. At most 10 open requests per student.

**Done when:** a student requests, the team marks it added, the student gets an alert.

**Risk:** MEDIUM.
