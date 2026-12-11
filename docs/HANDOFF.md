# Handoff

Last updated Dec 6, 2026 (started Nov 29, 2026). This file summarizes decisions and next steps. The plans in `docs/plans/` hold the full detail; app features and their status are in [features/](features/README.md).

## Decisions (made by the user)

- **The question generator must learn.** Design: our own small encoder-decoder transformer ("own_transformer"), pretrained from scratch on open text, then fine-tuned. Templates and an LSTM are baselines for comparison.
- **Timeline:** 13 weeks, Nov 30 2026 to Feb 28 2027, ending with a 3-week pilot with students.
- **The user starts every important run;** the agent writes code and run cards. See [the runbook](runbook/README.md).
- **Datasets:**
  - Pretraining: English Wikipedia (first 8 of 41 shards of the `wikimedia/wikipedia` 20231101 dump), Simple Wikipedia, and OpenStax textbooks (repeated 3 times).
  - Fine-tuning stage 1: SQuAD, SciQ, RACE.
  - Fine-tuning stage 2: EduQG, with 20% of stage 1 data mixed back in.
  - TQA is excluded (license).
- **Libraries are fine; pretrained weights are not.** Stick with the current plan (plain PyTorch).
- **Premade courses and lessons are the default content** in the app, curated by the team. Generating questions from uploaded files is optional. Choose subjects from what Arellano student-athletes actually take; the needs-assessment survey will tell us. Do not center the product on computer science.
- **Honest limit of the generator:** it asks about what the lesson text says (definitions, facts, lists, steps, true/false). It does not trace code or do calculations (for example "what does this pseudocode print?"). Calculation questions are future work, possibly a separate rule-based module.

## Done

- **Week 1 agent work (committed and pushed as `c349337` on `roadmap-v2`):**
  - `app/lm`: model, span corruption, tokenizer, shards, trainer (checkpoints, exact resume, NaN stop, TensorBoard, samples), `doctor`, `benchmark`, CLI.
  - `app/datasets`: `wikidump.py`, `pretext.py`, plus additions to `corpus.py` and `http.py`.
  - Configs, `requirements-train.txt`, tests (`tests/test_lm.py`, `tests/test_pretext.py`). All 133 backend tests passed, lint was clean, and a full toy run (shards, pretrain, resume, benchmark) worked.
  - Run cards `docs/runbook/01` to `07`.
- **Needs-assessment questionnaire:** `docs/instruments/needs-assessment-questionnaire.md` (printable) and `docs/instruments/create-needs-assessment-form.gs` (Apps Script that builds the Google Form). An "Invalid data updating form" error was fixed: choices with page navigation can't be mixed with plain choices.

- **Docs (committed and pushed as `7fbde9d` on `roadmap-v2`):** `docs/plans/`, `documents/` (now `docs/instruments/`) and this file.

## Next steps (in order)

1. **User:** run the Apps Script, replace the college and sport placeholders in the form, and get it reviewed by the adviser and 2 to 3 experts before distributing.
2. **User:** ASUS setup, run card `docs/runbook/01-asus-setup.md`. Send back the `python -m app.lm doctor` output and whether Ubuntu or WSL2 was used.
3. **User:** card 02 (downloads, can run overnight). Then cards 03 to 07 in Week 2: clean the corpus, train the tokenizer, build the shards, run the benchmark (rule G1 picks the model size), start pretraining (up to 5 days).
4. **Agent, Week 2 per plan section 9:**
   - Fine-tuning task loaders: `qa-data-download` for SQuAD with the Du split, SciQ, RACE and EduQG (check the EduQG license first).
   - Metrics, the LSTM baseline, and the trimmed templates.
   - The run card for fine-tuning.
5. **Group:** pilot ethics and adviser request (the slowest item), and gold lessons (at least 20 lessons in at least 4 subjects by Week 5).

## App changes (Dec 5)

- **Subject categories** are free text on each subject (`subjects.category`), with suggestions in `backend/app/services/categories.py`. A new program needs no code change: it appears in the filters once a subject uses it. CSV import accepts an optional `category` column.
- **Flashcards** (own tab, private per student) are practice only. They do not change mastery (BKT), because self-marked answers are not reliable evidence. Decided by the user.
- **Pages** are listed once in `frontend/src/components/navigation.ts`; the top bar, phone tab bar and footer read it.
- Run card 08 (database migration `0003_flashcards`) is done.
- **Question reports** ([feature 1](features/01-report-question.md)): a reported question is hidden for that student and their mastery is replayed from the stored answers without it. Deleting your own question replays too.
- Run card 09 (database migration `0004_question_reports`) is done.
- **Recommender check** ([feature 3](features/03-recommender-check.md)): Part A tests pass; Part B run on Dec 6 (`backend/results/experiments/main/`): the variant chosen on development data (learning rate 0.05 + shrinking exploration) beats the mastery rule on held-out populations by +0.042 [+0.038, +0.045] topics per study hour, mostly where learning differs from the rule's assumptions; it ties the rule where they match. **Decided Dec 6:** the pilot runs Q-learning with these settings, frozen, with the mastery rule as the reported baseline (Part C). Run card 11 is done (Dec 10): migration `0005`, Q-table rebuilt with 71 entries, `RECOMMENDER_POLICY=q_learning`.
- **Security and reproducibility (Dec 10):** the app and `export-logs` refuse a missing, placeholder or short `SECRET_KEY` (it signs logins and pseudonymizes exported logs); a random key is now in the Mac `backend/.env` and must stay the same for the whole pilot. App and dev Python dependencies are pinned to exact versions; training dependencies get pinned on the ASUS after run card 01.
- **Requests (feature 4, Dec 10):** built; students request premade subjects and topics, matching names join one request, and the Team page ranks them by student count. Run card 14 done Dec 10.
- **Team role (feature 3b, Dec 10):** built; developers are made team with `python -m app.cli make-team <email>` (terminal only). Team page shows reported premade questions grouped per question, no student names. Run card 13 migration done Dec 10; `make-team` for the developers still to do.
- **Code cleanup (Dec 10):** subject and topic logic moved from `api/catalog.py` into `services/catalog.py` (routes only validate and delegate); shared subject helpers moved to `frontend/src/lib/subjects.ts` with tests; one `Segmented` control in `ui.tsx`; unused Barlow font packages removed; `test_lm.py` now skips cleanly when numpy is missing.
- **Flashcard review schedule** ([feature 9](features/09-flashcard-review-schedule.md), Dec 10): Leitner boxes (1, 2, 4, 8, 16 days) per student and card; sets show "N due today"; due-only study saves each answer. Flashcards still do not change mastery. Run card 12 (migration `0006_flashcard_reviews`) done Dec 10.
- **Guess rate by number of choices** ([feature 8](features/08-guess-rate-by-choices.md), Dec 10): BKT uses 1 / number of choices as the guess rate per answer instead of a flat 25%, so a correct true/false answer counts less. Same numbers as before for 4 choices. `recalc-mastery` exists for stored values; nothing needed changing. Must not change during the pilot.
- **Editing own subjects and topics** ([feature 2](features/02-edit-subjects-topics.md)): rename and describe a subject, rename, reorder and delete topics. Premade subjects stay read-only. No database change.

## Open issues

- **Gold lessons don't exist yet** (`backend/data/gold/files/` is empty and git-ignored), so the corpus overlap filter currently removes nothing. The plan adds a check in Week 6: compare each test lesson against the built corpus and replace any lesson that overlaps. That check is not built yet.
- **The benchmark results will decide the final micro-batch size and gradient checkpointing** in the chosen config. Update the config after the user sends `benchmark` output.
- **The plan still uses old command names** (`lm-pretrain`). The real commands are `python -m app.lm pretrain` and so on (plan section 10).

## What to send the agent after each run

Whatever the run card's section 8 asks for, usually the last 30 lines of output or a named result file.
