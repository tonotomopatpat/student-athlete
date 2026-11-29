# Sideline: Student-Athlete Learning Assistant (revised)

**Superseded.** The first plan for the app, kept for history. Its to-do statuses were not kept up to date, so they are dropped here. Current plans: `improvement-roadmap.md` and `learned-generator.md`.

## Decisions
- Users: students only. No instructor, admin or adviser role.
- Stack: React + Tailwind (PWA), single FastAPI backend, MySQL (SQLite for dev/tests). Laravel dropped; Objective 2 needs rewording. If the adviser requires Laravel, switch to Laravel + FastAPI AI service (more setup and build time).
- No AI API anywhere. BKT is a probability update, Q-learning is a lookup table with an update rule, both implemented locally in Python.
- No question generation, no text/image/handwriting recognition. Uploads are stored and shown only.
- Notifications: in-app + Web Push (PWA), duplicate-safe.
- No documentation, ERD or diagrams in this phase.

## Content model
- Built-in subjects (catalog): general education subjects common to all programs, with a pre-made question bank and diagnostic questions, loaded once by a CLI script from CSV. Two clearly labeled sample subjects ship first; real Arellano GE subjects and questions replace them later with no code change.
- Personal subjects: a student creates subjects and topics, uploads materials, and adds own questions (single form, bulk paste, CSV). Visible only to that student.
- A topic enters recommendations only with at least 5 questions (diagnostic completed or no diagnostic questions).
- UI warns that mastery depends on the answer keys the student wrote.

## Core logic
- BKT (`backend/app/ml/bkt.py`): per-topic params, updates on answered questions only; reading gives no evidence.
- Recommender: topic by priority rule (lowest mastery, nearest deadline); activity type by shared Q-learning (review, practice, quiz, revisit). State = mastery bucket x urgency x available-time bucket x recency. Priors from mastery-learning rules, pretrained on simulated students, updated online. Reward = completion bonus + 4 x BKT mastery change; skip penalty. Every state, action, Q-value, reward logged.
- Scheduler (`backend/app/scheduling/planner.py`): recurring commitments, study window, buffer, Asia/Manila time; never double-books; reports when nothing fits; replans on commitment change.
- Simulation: random / fixed sequence / mastery-rule / Q-learning compared on simulated learners across train and shifted environments. Labeled simulation only.

## Already built (backend, untested except simulator smoke run)
- `core/{config,clock,db,security}.py`, `ml/{bkt,qlearning,simulator}.py`, `models.py`, `scheduling/planner.py`, `.gitignore`, `.env.example`, venv with dependencies.

## Remaining
1. Cleanup: remove `instructor` role; add `owner_id` (nullable) to `Subject`; mark question source.
2. Backend: errors, deps, auth, catalog, materials, questions, assessments, schedule, recommendations, notifications, CLI import/seed.
3. Frontend: Vite React TS Tailwind PWA; today-first mobile UI; bottom tabs on mobile, side rail on desktop; self-hosted fonts.
4. Tests: BKT sequences, Q update, planner overlap and no-slot, notification dedup, authorization (cross-student access), upload validation, end-to-end flow.
5. Run simulation at larger sample size and report results as they are.

## Thesis points to raise with the adviser
- Stack change (Laravel dropped).
- "General subjects regardless of course" and "students write their own questions" are interpretations, not thesis wording.
- Simulation study is an addition; a small real-student pilot (pre/post mastery) is the strongest evidence if feasible.
- Inconsistencies: Objective 1.B/1.C duplicate, Figure 6 caption, Zhang 2024 vs 2025, "six criteria" vs five listed.
