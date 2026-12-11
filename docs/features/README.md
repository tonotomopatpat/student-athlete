# App features

App features, planned Dec 5, 2026 (steps 8 to 10 added Dec 6) and built one at a time in this order. One file per feature; each file's `Status:` line is the only place its status is written.

The question generator and its training are not covered here (see [learned-generator.md](../plans/learned-generator.md)).

| Step | Feature | Size | Database change |
|---|---|---|---|
| 1 | [Report a wrong question](01-report-question.md) | M | yes |
| 2 | [Edit subjects and topics](02-edit-subjects-topics.md) | S | no |
| 3 | [Recommender check](03-recommender-check.md) | M | only if the policy changes |
| 3b | [Team role](03b-team-role.md) (needed by 4, 5) | S | yes |
| 4 | [Request a subject or topic](04-request-subject-topic.md) | S | yes |
| 5 | [News: announcements and Arellano links](05-announcements-news.md) (small version, Dec 11, 2026) | S | yes |
| 6 | ~~Study guides~~ (dropped Dec 11, 2026: students upload their own class material instead) | - | - |
| 7 | [Study groups](07-study-groups.md) | L | yes |
| 8 | [Guess rate by number of choices](08-guess-rate-by-choices.md) | S | no |
| 9 | [Flashcard review schedule](09-flashcard-review-schedule.md) | M | yes |
| 10 | [Warmer look, real calendar, add-a-subject steps](10-ui-redesign.md) | L | no |
| 11 | ~~[Redesign 2](11-ui-redesign-2.md)~~ (discarded Dec 11, 2026) | - | - |
| 12 | [PySports look: trial on the Plan page](12-pysports-look.md) | M | no |
| 13 | [PySports look: rollout to the whole app](13-pysports-rollout.md) | L | no |
| 14 | [Week load chart on Progress](14-week-load-chart.md) | S | no |
| 15 | [UI polish: layout, spacing and positioning](15-ui-polish.md) | M | no |
| 16 | [Accounts: forgot password, delete, download my data](16-accounts.md) (roadmap Phase 9) | M | yes |

Size: S is small, M is medium, L is large.

To see every status at once, from the repo folder:

```bash
grep -m1 '^Status:' docs/features/[0-9]*.md
```

The pilot is the last 3 weeks of the thesis schedule (about Feb 8 to 28, 2027), so anything students should use in it must be finished before then.

## How each feature goes

1. You pick it and answer its question under "You decide".
2. If it changes the database, stop your dev server first. A server running with `--reload` migrates your real database as soon as a new migration file is saved.
3. The agent writes the code and small tests, then checks it on a scratch database.
4. You back up and migrate your database (run card), try the feature, and commit.

A new feature starts as a copy of [_template.md](_template.md).

## Not in this plan

Changing or resetting a password, deleting or exporting an account, and offline use.
