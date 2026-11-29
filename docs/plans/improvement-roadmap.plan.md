---
name: Sideline Improvement Roadmap
overview: "Full ordered plan for Sideline v2. Students no longer write questions: they upload a syllabus and lessons, and a self-built generator (no external API, no pretrained language model; OCR is the only exemption) creates topics and questions. The plan defines the data needed, every algorithm used, and each phase with inputs, outputs and exit criteria."
todos:
  - id: p0-ci
    content: "Phase 0: tag v1-baseline, add CI (backend, frontend, e2e, audit), pin TypeScript to stable 5.x"
    status: completed
  - id: p1-db
    content: "Phase 1: Alembic baseline, MySQL compatibility pass, docker-compose MySQL, tests on MySQL in CI, Q-cell locking"
    status: completed
  - id: d1-data
    content: "Data track (your group, starts in Phase 2): collect gold lessons and syllabi, fill manifest with source and license, split dev and held-out test"
    status: completed
  - id: d2-corpus
    content: "Data track: choose and download tagger treebank and background corpus, record licenses, exclude gold lessons from the corpus"
    status: in_progress
  - id: p2-ingest
    content: "Phase 2: safe document ingestion (PDF/DOCX/PPTX/TXT text layer), structure detection, syllabus-to-topics with preview screen, sandboxed parsing limits"
    status: completed
  - id: p3-nlp
    content: "Phase 3: own sentence splitter, tokenizer, averaged-perceptron POS tagger trained on a public treebank, chunker, background statistics, PPMI-SVD embeddings, per-component evaluation"
    status: pending
  - id: p4-gen
    content: "Phase 4: concept extraction, question templates, distractor selection, quality gate, generator CLI, golden tests"
    status: pending
  - id: p5-eval
    content: "Phase 5: labeling workflow, ranker training, human-graded evaluation with ablations, per-template ship decision, decision gate"
    status: pending
  - id: p6-product
    content: "Phase 6: generation jobs, upload-to-questions flow, source citation, report-question flow with BKT replay, optional review queue, student-written questions kept as optional"
    status: pending
  - id: p7-ocr
    content: "Phase 7: OCR for scanned pages and photos using Tesseract, text-correction step, handwriting as best-effort"
    status: pending
  - id: p8-rl
    content: "Phase 8: diagnose RL result, experiment harness, held-out evaluation, candidate fixes, policy versioning, decision gate"
    status: pending
  - id: p9-accounts
    content: "Phase 9: verify/forgot/reset/change-password, token versioning, account delete and data export"
    status: pending
  - id: p10-deploy
    content: "Phase 10: Dockerfile, compose with MySQL and Caddy, startup validation, health check, single scheduler, security review, backups"
    status: pending
  - id: p11-pilot
    content: "Phase 11: consent, pre/post test, SUS survey, study arms, generator-quality field metrics, pilot-report CLI, BKT parameter fitting"
    status: pending
  - id: p12-offline
    content: "Phase 12 (optional): vite-plugin-pwa caching, offline banner, cache clearing on logout, offline e2e test"
    status: pending
isProject: false
---

# Sideline Roadmap v2

**Update (Nov 27):** `sideline_learned_generator_addendum.plan.md` changes this roadmap and wins where they disagree. The main question generator is now our own transformer, pretrained from scratch and fine-tuned (no outside model). Templates are a trimmed baseline and fallback. Phase 3 drops the PPMI-SVD embeddings. Phase 5 is replaced. Phase 7 is a stretch goal. Phase 12 is dropped. The schedule is 13 weeks to Feb 28, 2027. The user starts every important step, never the agent: setup, data downloads, all training, thesis evaluation runs, model freezing, migrations on real databases, and deployment. The agent gives a run card for each (addendum section 5.0). For token-heavy work (large files, dataset inspection, bulk edits), the agent writes a Python script for the user to run instead.

All paths are under `student-athlete/`. Nothing is built until you approve. Schema and auth changes are HIGH risk under your rules: each gets a forward and backward migration, a rollback step and a draft PR.

Contents: 1) the idea in one page, 2) the data you need, 3) the algorithms, 4) a worked example, 5) the phases, 6) quality and evaluation, 7) security, 8) your group's tasks, 9) assumptions.

---

## 1. The idea in one page

- A student uploads a syllabus. The system proposes the subject and topic list; the student confirms with one tap.
- The student uploads lessons (slides, handouts, notes). The system builds multiple-choice questions from the lesson text, each with the source sentence as its explanation.
- The student does not have to write or review anything. Mastery tracking (BKT), activity choice (Q-learning) and scheduling around classes and training work as they do today.
- Nothing in question generation calls an outside service or uses a pretrained language model. OCR for scanned pages and photos is the only exemption.
- Honest limit: it can ask about what the lesson says (facts, definitions, lists, causes, steps). It cannot ask reasoning or calculation questions, and sparse slide decks give few questions.

```mermaid
flowchart LR
  syll[Syllabus upload] --> topics[Topic list proposal]
  topics --> confirm[Student confirms]
  lesson[Lesson upload] --> extract[Extract text and structure]
  extract --> generate[Generate questions]
  confirm --> generate
  generate --> bank[Private question bank]
  bank --> bkt[BKT mastery]
  bkt --> rl[Q-learning picks activity]
  rl --> plan[Scheduled around classes and training]
```

---

## 2. The data you need

There are three different kinds of data. They are easy to confuse, so they are kept apart on purpose.

### A. Training data for our language tools (someone else's annotations, public)
- **Used for:** training our own part-of-speech tagger (the tagger is ours; the dataset is data).
- **Source:** the Universal Dependencies English treebanks. EWT (about 250,000 words of web text) is the main one. GUM adds academic and how-to genres that look more like lessons. Check each license (CC BY or CC BY-SA family) and credit them.
- **Effort for you:** none, we download it.

### B. Background text corpus (unlabeled)
- **Used for:** knowing which words are common (so "the process" is not a key term) and for training our word embeddings.
- **Source:** openly licensed textbooks (OpenStax: Psychology, Sociology, Economics, Biology, Statistics, Philosophy, US History) and a subset of Wikipedia articles on general-education topics. Aim for 10 to 100 million words. Check licenses.
- **Rule:** the gold lessons (below) must be removed from this corpus. Otherwise the test is contaminated.
- **Effort for you:** none, we download it. You pick the subjects it should cover.

### C. Gold lessons and syllabi (this is the test data, and also what trains the ranker)
This is the data only your group can provide. It is the real-world sample the generator is measured on.
- **What:** at least 20 lessons across at least 4 subjects, in the formats students actually have: slide decks (sparse), handouts, textbook chapters, lecture notes. Plus 15 to 20 syllabi for the topic-extraction test.
- **Where to get them:**
  - Your own course material and notes. Ask instructors for permission if the material is theirs.
  - OpenStax chapters and sections, exported to PDF, DOCX or PPTX, for the subjects where you have no other source.
  - Open courseware (for example MIT OpenCourseWare) and public syllabi from universities.
- **Split:** about 60% development lessons (used to build and train) and about 40% held-out test lessons. The held-out set is frozen and opened only for the final measurement.
- **Manifest:** a file `manifest.csv` records for each document its subject, format, source, license and split. Copyrighted material is not committed to git; it stays in a private drive and a git-ignored folder. Only openly licensed text and the manifest are committed.
- **Labels (the work):** the generator produces candidate questions from these lessons and your group grades them yes or no on four criteria (key correct, answerable from the source, clear wording, plausible wrong choices). Estimated effort:
  - Development labels: about 1,200 questions, one rater, plus a 20% overlap with a second rater to measure agreement. About 13 hours in total.
  - Held-out test labels: 300 questions, two raters. About 7 hours in total.
  - Outline labels: marking the true topic list for each syllabus and lesson, about 10 minutes each.
  - Spread over the group, that is roughly 20 to 25 hours.
- **Not the same as test fixtures:** small synthetic documents inside the repo are used for ordinary unit tests. They never count as evidence of quality.

---

## 3. The algorithms

Short answer to "are we creating a new algorithm": no. Every building block is an established, published technique that we implement ourselves. We do not claim a new algorithm. The thesis contribution is the combination, the design of the question templates and distractor method, the measured evaluation, and the integration for time-limited student-athletes.

If your adviser wants a novel algorithm, the one defensible place is the distractor-scoring and controlled-falsification method. Even then I would call it a design contribution backed by an ablation, not a breakthrough.

### Established techniques, implemented by us
- **Sentence splitting:** rule-based, with an abbreviation list (Dr., e.g., Fig.).
- **POS tagging:** averaged perceptron (Collins 2002, Honnibal 2013). Trained by us on the UD treebank.
- **Chunking:** noun-phrase and verb-phrase patterns over POS tags (regular-expression chunking).
- **Key-term scoring:** TF-IDF against the background corpus, and TextRank (Mihalcea and Tarau 2004), a graph ranking over word co-occurrence, plus layout signals (headings, bold, bullets).
- **Fact patterns:** Hearst-style lexico-syntactic patterns (1992) for definitions and lists ("X is a Y that...", "such as A, B and C"), and our own cue sets for cause and sequence.
- **Embeddings:** PPMI plus truncated SVD (Levy and Goldberg 2014), trained from scratch with numpy and scipy. Used to find terms that are similar but not the same.
- **Near-duplicate removal:** MinHash and Jaccard similarity.
- **Quality ranker:** logistic regression trained on your group's labels.
- **Lesson-to-topic routing:** TF-IDF cosine similarity between headings and topic names.
- **Evaluation statistics:** Wilson confidence intervals, Cohen's kappa, paired bootstrap.
- **Already in the app:** BKT (Corbett and Anderson 1995) and tabular Q-learning (Watkins 1989).

### Libraries used as tools (not pretrained models)
`numpy`, `scipy`, `scikit-learn` (training algorithms only), `pypdf`, `python-docx`, `python-pptx`, `defusedxml`, and in Phase 7 `pytesseract` with the Tesseract binary and `pypdfium2`.

### Where we write our own, not just call a library
The tagger, the sentence splitter, the chunker, the concept and fact extraction, the templates, the distractor selection and the quality gate are all our code.

---

## 4. Worked example

Source sentence in a lesson: "Photosynthesis is the process by which plants convert light energy into chemical energy."

1. The tagger finds "Photosynthesis" as the subject noun and the pattern "X is the process by which ..." as a definition.
2. The key-term score confirms it is a rare, central term in this lesson.
3. Cloze question: "______ is the process by which plants convert light energy into chemical energy." Answer: Photosynthesis.
4. Wrong choices: other terms of the same shape from the same lesson, such as Respiration, Fermentation and Transpiration, ranked by embedding similarity inside a band (close enough to be plausible, not synonyms).
5. The quality gate checks: the answer is in the source, none of the wrong choices appears in the stem, no pronoun needs outside context.
6. The explanation shown after answering is the source sentence: "From your lesson: Photosynthesis is the process..."

Where it can go wrong, and why measurement decides what ships: a true/false item made by swapping a term ("Ribosomes produce ATP") could accidentally be true. The generator only swaps when the sibling term has a different stated function in the same lesson and the false sentence does not appear in the text. The measured key-correct rate per template decides which templates are switched on.

---

## 5. Phases

Order and dependencies:

```mermaid
flowchart TD
  p0[0 Baseline and CI] --> p1[1 MySQL and Alembic]
  p1 --> p2[2 Ingestion and syllabus]
  p2 --> p3[3 NLP foundations]
  p3 --> p4[4 Generator v1]
  p4 --> p5[5 Evaluation and ranker]
  p5 --> p6[6 Product integration]
  p6 --> p7[7 OCR]
  p1 --> p8[8 RL rework]
  p1 --> p9[9 Accounts]
  p6 --> p10[10 Deploy and hardening]
  p9 --> p10
  p10 --> p11[11 Pilot]
  p8 --> p11
  p7 --> p11
  p11 --> p12[12 Offline optional]
  d[Data track A B C] -.-> p2
  d -.-> p5
```

Critical path: phases 2 to 6. Phases 8 and 9 can run alongside the generator work. The data track starts during Phase 2 because the gold lessons and the labeling are needed in Phase 5.

New folders: `backend/app/ingest/`, `backend/app/nlp/`, `backend/app/qgen/`, `backend/models/` (trained tagger and embeddings, versioned), `backend/data/gold/` (git-ignored), `backend/data/corpus/` (git-ignored), `backend/evaluation/` (scripts and result files).

### Phase 0: Baseline and CI (size S)
- **Goal:** every later change is checked automatically.
- **Build:** tag `v1-baseline`; CI jobs for backend (ruff, pytest), frontend (tsc, vitest, build) and end-to-end (Playwright and axe); non-blocking `pip-audit` and `npm audit`; pin `typescript` to 5.x in [frontend/package.json](student-athlete/frontend/package.json).
- **Exit:** a clean checkout passes CI with no manual steps.

### Phase 1: MySQL and Alembic (size M, HIGH risk)
- **Goal:** a production-grade database layer before any new tables.
- **Build:** replace `create_all` in the lifespan of [backend/app/main.py](student-athlete/backend/app/main.py) with Alembic (keep it in test fixtures only); baseline migration from [backend/app/models.py](student-athlete/backend/app/models.py); MySQL pass (string lengths on indexed columns, `utf8mb4` case-insensitive collation, JSON columns, datetime precision, cascades); `docker-compose` MySQL 8; full backend suite on MySQL via `TEST_DATABASE_URL` in the CI matrix; row lock or retry on the Q-cell upsert in [backend/app/services/recommender.py](student-athlete/backend/app/services/recommender.py).
- **Rollback:** every migration has a tested `downgrade`.
- **Exit:** all 75 existing tests pass on SQLite and MySQL; up then down then up migration test passes.
- **Needs from you:** Docker or a local MySQL.

### Phase 2: Document ingestion and syllabus (size M)
- **Goal:** a syllabus becomes a topic list with one confirmation tap, and lessons become clean structured text.
- **Inputs:** data track C (syllabi and lessons, development split).
- **Build:**
  - `ingest/pdf.py`, `docx.py`, `pptx.py`, `plain.py`: output a `Document` made of blocks (heading with level, paragraph, list item, slide) with page or slide numbers.
  - `ingest/structure.py`: outline from headings, numbering ("1.", "1.1", "Week 3", "Unit II") and slide titles.
  - `ingest/syllabus.py`: syllabus to subject name, topics and order.
  - Migration: `Material` gets `extracted_text`, `extraction_status` (pending, ok, failed, needs_review), `language`, `text_hash`; new `generation_job` table (material, status, counts, error).
  - Routing lessons to topics by TF-IDF cosine between lesson headings and topic names; unmatched sections wait in an "unsorted" list for one tap.
  - Frontend: "Start from your syllabus" on the Learn page with a preview and edit step before anything is saved.
  - Safe parsing of untrusted files (section 7).
- **Exit:** on the development syllabi, topic lists match the hand-marked outlines at a rate we report; hostile fixture files (huge, malformed, zip-bomb style) are rejected safely.

### Phase 3: NLP foundations, built by us (size L)
- **Goal:** the language tools the generator stands on, each measured on its own.
- **Inputs:** data A and B.
- **Build (`nlp/`):**
  - `sentences.py` and `tokens.py`: tested against hand-split paragraphs.
  - `tagger.py`: averaged-perceptron POS tagger; `train-tagger` CLI; model file under `backend/models/`; accuracy reported on the treebank test split, and on a small hand-tagged sample of real lesson text.
  - `chunker.py`: noun-phrase and verb-phrase chunks from tag patterns.
  - `stats.py`: document frequencies from the background corpus.
  - ~~`embeddings.py`: PPMI plus SVD embeddings~~ Dropped (see addendum): our pretrained language model replaces it.
  - Training commands such as `train-tagger` are run by the user, not the agent.
- **Exit:** tagger at roughly 95% on the treebank test split (target to confirm), each component has a regression test so later changes cannot silently degrade it.

### Phase 4: Generator v1 (size L)
- **Addendum change:** trimmed to templates (1) cloze and (2) definition to term, with sibling-term wrong choices. It is the baseline and the fallback. The main generator is the learned one in the addendum.
- **Goal:** turn a structured lesson into candidate questions, with sources.
- **Build (`qgen/`):**
  - `concepts.py`: key terms (TF-IDF, TextRank, layout cues) and facts from cue patterns: definitions, enumerations, causes, sequences, numeric facts.
  - `templates.py`, built and measured in this order: (1) cloze, (2) definition to term and term to definition, (3) which is or is not part of a list, (4) cause and effect, (5) which statement is correct (one true statement and falsified siblings), (6) put the steps in order.
  - `distractors.py`: sibling terms from the same section and lesson with matching chunk shape, chosen by embeddings inside a similarity band. Filters: not in the stem, not a substring of the answer, not a synonym or ancestor, length-matched, no "none of the above".
  - `gate.py`: drops unresolved pronouns, figure references, fragments, near-duplicates (MinHash); caps questions per sentence and per section so they spread across the lesson; prefers fewer, better questions.
  - Each question stores template, source sentence, source material, generator version, quality score and concept id.
  - `generate` CLI: run on one file and print questions with their sources, for inspection.
- **Tests:** golden outputs per template on fixture lessons; property checks (the key is always in the source; distractors never equal or contain the key); fixed-seed determinism.
- **Exit:** on the development lessons the generator produces questions for most topics; you can read a sample and judge it informally.

### Phase 5: Evaluation and ranker (size L)
- **Addendum change:** replaced by section 8 of the addendum (automatic metrics, blind human grading of templates, LSTM and transformer, gates G1 to G4).
- **Goal:** decide with evidence whether the generator is good enough to ship. Rules are set before tuning.
- **Inputs:** data C with labels (section 2).
- **Build:** the labeling workflow (candidates exported to CSV, graded in a spreadsheet, labels imported); logistic-regression ranker trained on development labels with features such as term rarity, sentence length, position in lesson, template, distractor similarity and pronoun count; evaluation script on the frozen held-out set.
- **Reported:** key-correct, answerable, clear and plausible-distractor rates with Wilson 95% intervals; Cohen's kappa; coverage (questions per 1,000 words; share of topics reaching 5 questions).
- **Ablations on the held-out set:** naive baseline (random sentence, random word, random distractors), rules only, rules plus ranker, plus embedding-based distractors. This is what shows the contribution is real.
- **Proposed targets (to confirm with you before testing):** key-correct at least 90% with lower interval bound at least 85%; overall acceptable at least 70%; kappa at least 0.6.
- **Per-template ship decision:** only templates that pass are enabled in the product.
- **If targets are missed:** tighten the gate and ship fewer templates; then allow one pretrained tagger for that single component and document why; then narrow the claim. Results are reported as they come out.

### Phase 6: Product integration (size M)
- **Goal:** upload a lesson, get questions, with no work from the student.
- **Build:**
  - Migration on `Question`: `source` (builtin, student, generated), `generator_version`, `source_material_id`, `source_text`, `template`, `quality_score`, `status` (active, hidden, reported), `report_count`. Counts in [backend/app/services/content.py](student-athlete/backend/app/services/content.py) only include `active` questions.
  - Generation jobs: upload creates a `generation_job`, a worker thread runs the pipeline, the frontend polls; per-user daily limit.
  - Topic page shows the new questions and an "Auto-generated" marker with the measured accuracy from Phase 5. An optional "Quick look" queue shows mid-confidence questions to keep or drop. No review is required.
  - Explanations show the source sentence ("From your lesson: ...").
  - Report button in quiz results (wrong answer, unclear, not in my lesson). A reported question is hidden for that student and their topic mastery is replayed from the stored responses without it. BKT is deterministic, so the replay is exact. Reports also feed the labeled set.
  - Optional, decided by simulation: raise the slip rate of generated questions by the measured key-error rate, so a wrong key costs less.
  - Student-written questions remain as an optional tool; the 5-question minimum per topic stays.
- **Tests:** job lifecycle; cross-student isolation of extracted text and questions; replay correctness; end-to-end from upload to quiz.
- **Exit:** a new student goes from syllabus upload to a first quiz without typing a question.

### Phase 7: OCR (size M)
- **Goal:** scanned lessons and photos of slides work too.
- **Build:** render pages and run Tesseract (local, no API) in a subprocess with limits; a text-correction screen so the student can fix recognized text before generation; low-confidence pages flagged. Handwriting is best-effort because Tesseract is weak on it; the screen says so and relies on correction.
- **Needs:** the Tesseract binary (added to the deploy image in Phase 10).
- **Exit:** a measured recognition error rate on a small set of real scans and photos.

### Phase 8: RL rework and evaluation (size M)
- **Problem:** Q-learning does not clearly beat the mastery rule. Suspected causes in [backend/app/ml/qlearning.py](student-athlete/backend/app/ml/qlearning.py) and [backend/app/ml/simulator.py](student-athlete/backend/app/ml/simulator.py): the reward is `0.1 + 4 x change in the mastery estimate`, which rewards moving the estimate (more questions) and ignores minutes spent while the metric is gain per study hour; the state has no sense of how much practice a topic has had; frozen Q-learning scored below random in the training environment, which points at pretraining and reward.
- **Build:**
  1. `experiment` CLI with fixed seeds and ablations written to JSON and a markdown summary: per-minute reward, discount 0, 0.5 and 0.8, learning rate, exploration schedule, prior on or off, an attempt-count state feature, pretraining size.
  2. Protocol set before tuning: tune only on development environments; score on held-out environments and on a population where each simulated student draws their own learning rates; primary metric topics mastered per study hour; paired comparison with the mastery rule on the same seeds; report every variant tried.
  3. Candidates adopted only if they win on held-out data: per-minute reward, a visit-count gate (follow the mastery rule until a cell has enough visits), a small per-student adjustment on the shared table.
  4. Simulator realism: skipped activities, variable time, forgetting tied to recency, each assumption documented in `EnvParams`.
  5. `policy_version` on `QCell` and `Recommendation`; a reset-and-retrain command.
- **Decision gate:** if nothing beats the rule on held-out data, the claim becomes "adaptive layer that helps when learner behavior differs from assumptions, with the rule as the safe baseline".

### Phase 9: Accounts (size M, HIGH risk)
- **Build:** `auth_token` table (user, purpose, SHA-256 hash, expiry, used time; single-use; 30 minutes for reset, 24 hours for verification); `token_version` on `User` inside the JWT so a reset signs out old sessions; endpoints for verify, forgot and reset (forgot answers the same way for any email), and change password; reuse the login rate limiter; SMTP settings in `.env.example` (development logs the link instead of sending); verification is a banner with resend, not a hard gate; frontend pages and a banner in `AppShell`; account deletion (removes lessons, extracted text and questions too) and "download my data" in Me.
- **Tests:** expired token, reused token, unknown email, old session rejected after reset, rate limit.
- **Needs from you:** an SMTP provider.

### Phase 10: Deployment and hardening (size M)
- **Build:** multi-stage Dockerfile (Node builds the frontend, Python serves it) with Tesseract in the image; compose with app, MySQL and an uploads volume; Caddy for TLS (HTTPS is required for the service worker and Web Push); startup validation (refuse the default `SECRET_KEY`, require secure cookies and VAPID keys in production); `/api/health` checks the database; one scheduler process only; security review (headers, downloads as attachments, cookie flags, CSRF posture, general rate limiting) using the Security Review pass; scheduled `mysqldump` plus the uploads volume, with a restore test.
- **Needs from you:** where it is hosted. Assumed: a small VPS with Docker.

### Phase 11: Pilot tooling and run (size M, needs adviser and ethics approval)
- **Build:** versioned consent record at registration, separate from using the app (withdrawal removes the student's data from exports); a fixed pre-test and post-test item set per topic marked assessment-only; in-app System Usability Scale plus a few usefulness questions; random assignment to Q-learning or the mastery rule (configurable); generator field metrics (report rate per template, questions kept versus dropped, share of topics that reach 5 questions, time from upload to ready); `pilot-report` CLI (engagement, mastery gain, pre/post change with paired test and interval, SUS score, arm comparison, item analysis); extended pseudonymized `export-logs`; offline BKT parameter fitting from the logs as a check on the defaults.
- **Note:** with 20 to 40 students this is exploratory, and the report says so. Analysis is run from the CLI on the server; there is still no admin role.

### Phase 12: Offline PWA (size S, optional)
- **Addendum change:** dropped for the 13-week timeline.
- **Build:** `vite-plugin-pwa` (Workbox) for the app shell and read-only views with stale-while-revalidate; quizzes stay online-only because mastery is computed on the server; offline banner; never cache `/api/auth/*`; clear caches on logout for shared phones; Playwright offline-mode test.

---

## 6. Quality and evaluation summary

- Generator: human-graded, frozen held-out set, intervals, ablations, per-template ship decision (Phase 5).
- Tagger and other NLP parts: measured on their own data (Phase 3).
- Topic extraction: compared with hand-marked outlines (Phase 2).
- OCR: error rate on real scans (Phase 7).
- RL: held-out simulation with paired comparison (Phase 8).
- Whole system: pilot with pre/post test and usability survey (Phase 11).
- Every phase: CI green on SQLite and MySQL, new tests for each new rule (validation, authorization, migrations up and down), no secrets in git, `.env.example` updated, one PR per phase, HIGH-risk phases as draft PRs awaiting your approval.

## 7. Security for untrusted uploads (from Phase 2)

- Hard limits on file size, page count, extracted text length and parse time; parsing in a subprocess with CPU and memory limits and a timeout.
- `defusedxml` for DOCX and PPTX; reject archives with an excessive compression ratio or entry count; never run macros or embedded objects.
- Extracted text is escaped on display and never rendered as HTML.
- Per-user upload and generation rate limits.
- Stored files keep uuid names; extracted text and questions follow the existing owner-only visibility and are covered by cross-student tests.

## 8. Your group's tasks

- During Phase 2: collect 20 or more gold lessons and 15 to 20 syllabi, fill the manifest, make the dev and held-out split, decide the subjects the background corpus should cover.
- During Phase 5: grade candidate questions (about 20 to 25 hours in total across the group) and mark true outlines.
- Before Phase 11: adviser and ethics approval, a pilot cohort, consent wording.
- Decisions: confirm the proposed targets in Phase 5 and the lesson language.

## 9. Assumptions to change if wrong

- Lessons are in English. Filipino and Taglish text falls back to pattern and layout methods only, with fewer questions.
- Dataset and corpus licenses allow this use (checked when the datasets are chosen).
- Hosting is a VPS with Docker; Docker or MySQL is available locally.
- Email verification is a banner, not a hard gate.
- The pilot has two arms and is exploratory.
- Students-only stays; the researcher works through the CLI.
