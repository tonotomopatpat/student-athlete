# 14. Week load chart on Progress

Status: approved and built Dec 11, 2026.

Step 14 of the [feature list](README.md). Size S; database change: no.

## What

A chart tile at the top of Progress: one stacked bar per week for the **last 8 weeks** (this week on the right), showing how many hours went to:

| Part | Color | From |
|---|---|---|
| Class | class color | class commitments |
| Training | training color | training commitments |
| Games | game color | competition commitments |
| Study done | study green | study sessions marked done |
| Other | gray | exams, travel and other commitments |

It answers "when can I realistically study around my commitments?" at a glance: a heavy training or game week next to a thin study bar.

Like the PySports stats screen: legend chips you can switch on and off, **All** / **None**, and an ⓘ button that explains what is counted. Under the chart, one line with this week's totals, e.g. "This week: 9 h class, 8 h training, 2 h games, 3 h study".

## Data (nothing new stored)

- Class, training, games and other: `GET /api/schedule` for the last 56 days (the endpoint allows up to 62).
- Study done: new read-only `GET /api/progress/study-done?start=&end=` (finished activities and their planned minutes, at most 62 days). Needed because `/api/schedule` only returns study sessions that are still planned. No database change.
- Hours are counted per day the item starts on; a week runs Sunday to Saturday, like the calendar.
- **Study** counts only sessions marked done, so it is real. Skipped and still-planned sessions are not counted.

## Honest limits (shown in the ⓘ text)

- Class, training and game hours come from the **plan**, not attendance: the app doesn't know if a practice was cancelled.
- A weekly commitment that was edited or deleted changes past weeks too, because the app keeps only its current version.
- A new account shows mostly empty weeks; the chart fills up as weeks pass.

## Accessibility

- The bars are an image with a text summary; a "Show as table" button shows the same numbers as a table.
- Colors are never the only cue: the legend chips and the table carry the names.

## Checks

- Unit tests for the weekly totals: weekly repeats, an item crossing midnight, done vs skipped sessions, empty weeks.
- Type check, Vitest, Playwright, and a browser look on a scratch database with 8 weeks of data, desktop and phone.

**Risk:** LOW (frontend only; no data or logic changes).

## As built

- `lib/weekLoad.ts` (weekly totals) and `components/WeekLoadChart.tsx` (chart, legend chips, All / None, "What counts", "Show as table", hover readout beside the bar with a total). Placed at the top of `ProgressPage.tsx`.
- Chart colors are their own tokens (`--color-viz-*` in `index.css`), light and dark steps, checked with a color-blindness validator. Study done sits at the bottom of each bar.
- Backend: `app/api/progress.py` (`study-done`), `StudyDoneOut` in `schemas.py`, tests in `tests/test_study_done.py`.
