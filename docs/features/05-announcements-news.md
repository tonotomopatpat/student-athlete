# 05. Announcements and news

Status: not started

Step 5 of the [feature list](README.md). Needs 3b. Size M; database change: yes. Written Dec 5, 2026 as a short plan; it gets a full build plan here when it is picked.

**Recommended:** the team posts them in the app, with an optional link to the original page. Your todo mentions pulling Arellano news from the university's websites. I would not scrape them: it breaks when a site changes and needs the school's permission. I have not checked whether the site offers a news feed.

**What the student gets:** the latest 3 on Today and a News page with the rest. Three kinds: app, school, sports.

**Work:** table `announcements` (title, body, kind, link, publish date, optional end date, author). Everyone reads; only the team creates, edits and deletes. Links must start with `http` or `https`.

**You decide:** team-posted (recommended), or fetched from a feed if the school has one and agrees.

**Done when:** a team post shows on a student's Today and disappears after its end date.

**Risk:** MEDIUM.
