---
name: Sideline Roadmap v2 Addendum - Own Pretrained Question Generator
overview: "In 13 weeks (Nov 30, 2026 to Feb 28, 2027), build and train our own small transformer from scratch: pretrain it on open text, fine-tune it to pick answers, write questions, answer questions and write wrong choices, then filter its output with checks and a ranker trained on the group's grades. No API, no outside model, no pretrained weights. Templates and an LSTM model are the baselines. The agent writes the code; every training run is started by you."
todos:
  - id: w1-env
    content: "Week 1 (you): set up the ASUS as the training machine (Ubuntu or WSL2, NVIDIA driver, CUDA PyTorch), free 60 GB of disk, run `lm-doctor`"
    status: pending
  - id: a1-lm-core
    content: "Week 1 (agent): app/lm package: config, tokenizer wrapper, encoder-decoder transformer, span corruption, training loop with live progress, checkpoints, resume, Ctrl+C save, toy-data unit tests"
    status: completed
  - id: a2-corpus
    content: "Week 1 (agent): corpus-download and corpus-build CLIs: Wikipedia, Simple Wikipedia, OpenStax, cleaning, exact paragraph dedupe, 8-gram contamination filter against gold lessons, license manifest, token shards"
    status: completed
  - id: r0-corpus
    content: "Week 1-2 (you): run corpus-download, corpus-build, tokenizer-train; check the corpus report"
    status: pending
  - id: g1-benchmark
    content: "Week 2 (you): run lm-benchmark, pick the model size with the G1 rule, record the choice"
    status: pending
  - id: r1-pretrain
    content: "Week 2-3 (you): start lm-pretrain, watch samples and curves, resume after interruptions"
    status: pending
  - id: a3-tasks
    content: "Week 2-3 (agent): qa-data-download CLI; SQuAD, SciQ, RACE and EduQG loaders; four task formats; mixture sampler; metrics (BLEU-4, ROUGE-L, EM, F1); LSTM baseline; trimmed templates"
    status: pending
  - id: r2-finetune
    content: "Week 4-5 (you): lm-finetune stage 1 (pretrained, and from random init as ablation), lm-finetune stage 2 on EduQG, qg-lstm-train, lm-eval; gate G2"
    status: pending
  - id: a4-pipeline
    content: "Week 3-5 (agent): qgen/learned pipeline: passages, answer extraction, question writing, round-trip check, wrong choices, gate, grading export and import"
    status: pending
  - id: r3-dapt
    content: "Week 6 (you): lm-dapt on textbook and development-lesson text, re-fine-tune, generate development candidates"
    status: pending
  - id: g2-dev-labels
    content: "Week 6-7 (group): grade about 1,200 development questions; (you) ranker-train, thresholds, freeze generator v1.0; gate G3"
    status: pending
  - id: a5-product
    content: "Week 6-8 (agent): Phase 6 integration with the learned generator, CPU inference, model registry and startup checks, template fallback"
    status: pending
  - id: g3-heldout
    content: "Week 8-9 (group): blind held-out grading of three systems, two raters; (agent) results report; gate G4 ship decision"
    status: pending
  - id: p-pilot
    content: "Week 9-13: deploy (Phase 10), pilot for 3 weeks (Phase 11), pilot report, buffer"
    status: pending
isProject: false
---

# Addendum: our own pretrained question generator

Applies to `sideline_improvement_roadmap_010cb399.plan.md`. Where the two disagree, this file wins. All paths are under `student-athlete/backend/` unless stated otherwise.

## 0. Decisions locked in

- **Approach:** we build and train our own small transformer, the same family as ChatGPT-class models but about a thousand times smaller. Training has two stages:
  1. **Pretraining:** it learns English from about 1 billion words of open text.
  2. **Fine-tuning:** it learns four question tasks from public question datasets.
- **No outside model:** no API, no downloaded model weights. Libraries (PyTorch, SentencePiece, NumPy, scikit-learn) are tools; every weight is trained by us.
- **Baselines kept:** the template generator (Phase 4, trimmed) and an LSTM model trained from scratch. They exist to prove the main model is better, and templates are also the fallback.
- **Who runs what:** the agent writes code and runs unit tests on toy data only (a few seconds, tiny fake inputs). You start every important step yourself, not just training. The full list is in section 5.0. For each one the agent gives you a run card (format in section 5.0) and waits for your result before continuing. You see training progress live in the terminal and in TensorBoard.
- **Token-saving rule:** when a task would use a lot of the agent's tokens, the agent writes a Python script and you run it (section 5.0). Examples: reading big files or outputs, inspecting datasets, bulk or repetitive edits, generating many files.
- **Time:** 13 weeks, Nov 30, 2026 to Feb 28, 2027, including the pilot. The schedule is in section 9.
- **Hardware:**
  - **ASUS TUF 15 (RTX 3050, CUDA):** the main training machine.
  - **Mac M5:** development, the LSTM baseline, evaluation and running the app.
- **Language:** English lessons only, as in the roadmap.

## 1. What changes in the roadmap

- **Phase 3:** keep the sentence splitter, tokens, tagger, chunker and background statistics; they feed the templates and the ranker features. Drop `embeddings.py` (PPMI-SVD): our language model replaces it.
- **Phase 4:** trimmed to two templates, (1) cloze and (2) definition to term, with wrong choices taken from sibling terms in the same lesson. It is the baseline and the fallback, not the main generator.
- **New Phase 4b:** this file, sections 3 to 7.
- **Phase 5:** replaced by section 8 of this file.
- **Phase 6:** uses the learned generator first and templates second (section 7).
- **Phase 7 (OCR):** stretch goal after Week 9 only.
- **Phase 8 (RL) and Phase 9 (accounts):** unchanged; the agent builds them during Weeks 3 to 7 while the GPU is busy.
- **Phase 12 (offline):** dropped for this timeline.

## 2. How it works, end to end

```mermaid
flowchart TD
  corpus["Open text: Wikipedia, Simple Wikipedia, OpenStax"] --> tok[Tokenizer trained by us]
  tok --> pre["Pretraining: fill in missing spans"]
  pre --> ft["Fine-tuning stage 1: SQuAD, SciQ, RACE, 4 tasks"]
  ft --> ft2["Fine-tuning stage 2: EduQG, educator-written"]
  ft2 --> dapt["Domain adaptation on textbook and lesson text"]
  dapt --> gen[Generation pipeline]
  lesson[Student lesson] --> gen
  gen --> rt[Round-trip check]
  rt --> dg[Wrong choices]
  dg --> rank["Ranker trained on group grades"]
  rank --> bank[Question bank]
  bank --> bkt[BKT and Q-learning]
```

Worked example. The lesson sentence: "Photosynthesis takes place in the chloroplasts, where light energy is converted into chemical energy."

1. **Answer extraction:** the model proposes "chloroplasts" and "light energy is converted into chemical energy".
2. **Question writing:** with "chloroplasts" highlighted, it writes "Where in the plant cell does photosynthesis take place?"
3. **Round-trip check:** the model answers its own question from the passage. It says "the chloroplasts", which matches the intended answer, so the question is kept. A question that comes back with a different answer is dropped. This is the main defense against wrong keys.
4. **Wrong choices:** it proposes "mitochondria, ribosomes, nucleus". Filters remove any choice that equals or contains the answer.
5. **Ranking:** the ranker scores the question and the gate decides whether it is shown.
6. **Explanation:** the explanation is the source sentence, as in the roadmap.

What makes this smarter than templates: the model has learned how English questions are phrased from about 100,000 human-written questions. It can ask "where", "why", "how" and "which" questions in its own words instead of blanking a word out.

## 3. Data

All data is text or human-written questions. No model weights are downloaded. Every source goes into `data/corpus/MANIFEST.csv` with URL, license, date, file hash and size.

### 3.1 Pretraining corpus (unlabeled)

- **English Wikipedia:** the `wikimedia/wikipedia` dump (`20231101.en`), downloaded as Parquet text files. These are data files, not a model. Use about 1 billion tokens of it. License CC BY-SA 3.0 and GFDL.
- **Simple English Wikipedia:** the same dump, `20231101.simple`, all of it. Its plainer language is closer to lesson style. License CC BY-SA 3.0.
- **OpenStax textbooks:** about 30 books in general-education subjects, as PDFs. They are extracted with our own Phase 2 ingestion code and repeated 3 times in the mix because they are the most lesson-like text. Licenses are mostly CC BY 4.0, some CC BY-NC-SA 4.0; record each book.
- **Cleaning (`corpus-build`):**
  - Remove tables, references and lists of links.
  - Normalize Unicode.
  - Drop documents shorter than 50 words.
  - Language check with our Phase 3 `language.py`.
  - Exact duplicate paragraph removal (normalized hash). Built: MinHash was dropped as unnecessary for Wikipedia plus OpenStax.
- **Contamination filter:** remove any document whose 8-word sequences overlap a gold lesson by 20% or more, and any paragraph overlapping by 50% or more (the existing Phase 3 filter, reused). This matters because some gold lessons may be OpenStax chapters; without it, the held-out test would be invalid. Gold lessons do not exist yet in Week 1, so a contamination check of each new test lesson against the built corpus is added (Week 6, before G3); overlapping test lessons are replaced instead of rebuilding the corpus.
- **Output:**
  - Token shards in `data/corpus/shards/`, as NumPy uint16 memory-mapped files (about 2.5 GB for 1.2 billion tokens).
  - A `corpus-report` with tokens per source, duplicates removed and documents removed by the contamination filter.
- **Disk:** about 60 GB free on the ASUS: raw downloads, shards, checkpoints.

### 3.2 Fine-tuning data (human-written questions)

- **SQuAD v1.1:** about 100,000 questions on Wikipedia paragraphs, with answer spans. Used for:
  - writing questions;
  - extracting answers;
  - answering questions.

  Use the sentence-level split from Du et al. (2017) so our scores are comparable with published ones. License CC BY-SA 4.0.
- **SciQ:** about 13,700 science exam questions, each with 3 human-written wrong choices and usually a support paragraph. Used for:
  - writing questions;
  - writing wrong choices.

  License CC BY-NC 3.0.
- **RACE:** about 100,000 questions from English exams, each with 3 wrong choices. Used for writing wrong choices. License: non-commercial research only.
- **EduQG (Hadifar et al. 2023):** 3,397 multiple-choice questions written by educators, not crowd workers, for 13 OpenStax textbooks (283 chapters; math-heavy subjects excluded).
  - Each question has its source passage, the correct answer, wrong choices and a cloze version; 903 have a Bloom's taxonomy level.
  - Source: the authors' GitHub repository (`hadifar/question-generation`, files `raw_data/qg_train_v0.json` and `qg_valid_v0.json`).
  - It is the closest match to our task (textbook text in, exam-style question out) but too small to learn from alone, so it is the second fine-tuning stage (section 4.4).
  - Splits by chapter so no chapter appears in two splits: our development split is 10% of their training chapters, and their validation file is our test split.
  - License: check the repository's license before use and record it in the manifest. The OpenStax source texts are CC BY 4.0. If the license does not allow this use, drop EduQG and keep stage 1 only.
- **Not used: TQA** (textbook question answering, 1,076 CK-12 lessons). The dataset is listed as CC BY-SA, but CK-12's current license prohibits using its materials to train AI or machine-learning models. Recorded here so the panel sees it was considered and excluded on purpose.
- **Contamination rule for questions:** if a gold lesson is an OpenStax chapter that EduQG also covers, remove those EduQG questions from training. The 13-word overlap filter from section 3.1 runs on EduQG passages too.
- **Thesis consequence:** SciQ and RACE are fine for a thesis. The model card states that the trained model inherits these non-commercial terms.
- **Why SQuAD stays even though its topics look unrelated:** fine-tuning teaches the skill of turning a passage and an answer into a question, not subject content. The facts in each generated question come from the student's lesson at generation time. SQuAD gives the volume (about 100,000 examples) and the published benchmark that makes our numbers comparable. EduQG and domain adaptation then close the gap to lesson style.

### 3.3 Our own data

- **Gold lessons:**
  - Development split, about 60%: used for domain adaptation, threshold setting and ranker labels.
  - Held-out split, about 40%: frozen, used once for the final result.
  - Same manifest and rules as the roadmap.
- **Grades:** section 8.

## 4. The model

### 4.1 Tokenizer

- SentencePiece unigram model trained by us on a 10-million-sentence sample of the corpus.
- 32,000 pieces, byte fallback (no unknown characters).
- Special tokens:
  - `<pad>`, `</s>`, `<unk>`;
  - `<hl>`, which marks the answer inside a passage;
  - `<sep>`, which separates list outputs;
  - 100 sentinel tokens `<extra_id_0>` to `<extra_id_99>` for pretraining.
- Command `tokenizer-train`; about an hour on CPU. Output `models/tokenizer/v1/`.

### 4.2 Architecture (written by us in plain PyTorch, about 500 lines)

- **Type:** encoder-decoder transformer (Vaswani et al. 2017), in the style of T5 (Raffel et al. 2020). The encoder reads the passage, the decoder writes the output. Encoder-decoder is the better fit at this size for "read this, write that" tasks.
- **Parts:**
  - Pre-normalization with RMSNorm.
  - Rotary position embeddings (RoPE) in self-attention.
  - GELU feed-forward layers.
  - Tied input and output embeddings.
  - Attention through PyTorch `scaled_dot_product_attention`, which uses the fast kernels on the RTX 3050.
- **Size options**, chosen by the benchmark in Week 2:
  - **small (default):** 6 encoder and 6 decoder layers, width 512, 8 heads, feed-forward 2048. About 60 million parameters.
  - **tiny (fallback):** 4 and 4 layers, width 384, 6 heads, feed-forward 1536. About 25 million parameters.
- **Precision:** bfloat16 mixed precision on the RTX 3050. Float32 on the Mac (MPS), where bfloat16 support is less reliable.
- **Memory on 4 GB:**
  - The small model with optimizer state is about 1 GB.
  - The rest goes to activations, with small micro-batches and gradient accumulation.
  - Gradient checkpointing is a switch if memory runs out.

### 4.3 Pretraining

- **Objective:** span corruption (Raffel et al. 2020). Remove 15% of the text in short spans (average 3 tokens), replace each with a sentinel, and the model learns to write the missing spans. This teaches grammar, word meaning and facts.
- **Settings (config file `configs/pretrain_small.json`):**
  - input 512 tokens, target 128;
  - about 32,000 tokens per optimizer step through accumulation;
  - AdamW, peak learning rate 1e-3 with 2,000 warm-up steps and cosine decay, weight decay 0.01;
  - one pass over about 1.2 billion tokens;
  - fixed seed.
- **Expected time:** my estimate is 1 to 3 days for the small model on the RTX 3050. The Week 2 benchmark replaces this estimate with a measured one.
- **Rule G1:** pick the largest size whose measured time for 1.2 billion tokens is at most 5 days. If even tiny is over 5 days, reduce the tokens until it fits.
- **Command:** `lm-pretrain --config configs/pretrain_small.json --run pretrain_v1`.

### 4.4 Fine-tuning (one model, four tasks, two stages)

- **Stage 1:** SQuAD, SciQ and RACE. Teaches the four skills from volume.
- **Stage 2:** EduQG only, starting from the best stage 1 checkpoint. Teaches educator-written, textbook-style questions and wrong choices. Settings:
  - lower learning rate (1e-4);
  - 2 to 4 passes;
  - early stopping on the EduQG development split;
  - a 20% replay of stage 1 data so the model does not forget the general skills.

Each example is plain text in, plain text out, with a task prefix (EduQG provides examples for question writing, answer extraction and wrong-choice writing):

- **Question writing:** `qg: <passage with <hl> answer <hl>>` to the question. From SQuAD and SciQ.
- **Answer extraction:** `ae: <passage>` to `answer1 <sep> answer2 <sep> ...`. From SQuAD (all answers asked about in that passage).
- **Question answering:** `qa: question: ... context: ...` to the answer. From SQuAD. Used by the round-trip check.
- **Wrong-choice writing:** `dg: question: ... answer: ... context: ...` to `wrong1 <sep> wrong2 <sep> wrong3`. From SciQ and RACE.

Settings:

- **Mixing:** proportional to dataset size, with each task capped so wrong-choice writing is not drowned out.
- **Optimization:** 3 to 5 passes, learning rate 3e-4 with linear decay, dropout 0.1.
- **Evaluation:** SQuAD development BLEU-4 is checked after every pass, and the best checkpoint is kept.
- **Commands:**
  - Stage 1: `lm-finetune --init runs/pretrain_v1/best.pt --config configs/finetune_stage1.json --run ft1_v1`.
  - Stage 2: `lm-finetune --init runs/ft1_v1/best.pt --config configs/finetune_stage2_eduqg.json --run ft2_v1`.
- **Ablations:**
  - Stage 1 with `--init random` gives the "no pretraining" result. It proves pretraining is what helps.
  - Comparing stage 1 alone with stage 1 plus stage 2 shows what the educational data adds.

### 4.5 Domain adaptation (Week 6)

- Continue pretraining for a short time (about half a day) on OpenStax plus the development-split gold lessons, then fine-tune again. This follows "Don't Stop Pretraining" (Gururangan et al. 2020).
- Held-out lessons are never used.
- Reported as an ablation, with and without adaptation.
- **Commands:** `lm-dapt --init runs/pretrain_v1/best.pt --run dapt_v1`, then stage 1 and stage 2 fine-tuning again starting from `runs/dapt_v1/best.pt`.

### 4.6 Baselines

- **LSTM:** answer-aware sequence-to-sequence model with attention and a copy mechanism (Du et al. 2017; See et al. 2017). Settings:
  - word embeddings learned from scratch;
  - two-layer bidirectional encoder;
  - hidden size 512;
  - trained on SQuAD question writing only.

  Runs on the Mac or the ASUS in hours. Command `qg-lstm-train`.
- **Templates:** trimmed Phase 4, no training.

## 5. Training runbook (you start every run)

### 5.0 Steps you initialize, and how the agent hands them to you

**You run these. The agent never does:**

- **Machine setup:** the ASUS training environment (driver, CUDA PyTorch, `.venv-train`) and the Mac environment.
- **Data:** `corpus-download`, `corpus-build`, `corpus-report`, and `qa-data-download` (SQuAD, the Du et al. split, SciQ, RACE, EduQG).
- **Every training run:**
  - `tokenizer-train`, `lm-benchmark`;
  - `lm-pretrain`, `lm-finetune` (stage 1, its random-init ablation, and stage 2), `lm-dapt`;
  - `qg-lstm-train`, the tagger (`train-tagger`), `ranker-train`.
- **Every run whose numbers go into the thesis:**
  - `lm-eval`;
  - `qgen-generate` for the development and held-out sets;
  - `grading-export` and `grading-import`;
  - the results report and `pilot-report`.
- **Freezing and switching models:** `model-freeze`, and pointing the server at a new model version.
- **Database migrations on any real database:** `alembic upgrade` and `alembic downgrade` on your local MySQL, the server and backups.
- **Deployment:** deploying to the server, starting the pilot, data exports.

**The agent may run:**

- unit tests on toy data;
- linters and type checks when you ask;
- read-only checks, such as reading files and `git status`.

**Run card.** Before each step the agent stops and gives you a card with:

1. **What and why:** one or two sentences.
2. **Before you start:** what must already be done, which machine (ASUS or Mac), free disk needed.
3. **Commands:** exact, copy-paste ready, in order, with the folder to run them from.
4. **How long:** the expected time (measured, once the benchmark exists).
5. **What you should see:** the progress line, sample outputs, the files that appear.
6. **How to check it worked:** a specific check, such as a file existing, a number in a range, or `lm-doctor` output.
7. **If it fails:** the common errors and the fix for each, how to resume, and when to stop and ask.
8. **What to send back:** the last 30 lines of output, or a named result file. The agent continues only after reviewing it.

**Token-saving scripts.** When a step would cost the agent many tokens, the agent writes a script for you to run instead of doing the work in chat.

- **When:**
  - reading or summarizing large files, logs or datasets;
  - checking thousands of records (for example the format of SQuAD or EduQG, corpus statistics, grading CSVs);
  - repetitive edits across many files;
  - generating many files or long boilerplate;
  - any output longer than about 200 lines.
- **Where:** `backend/scripts/tools/`, one file per task, named for what it does (for example `inspect_eduqg.py`), with a short docstring saying what it does and how to run it.
- **How they behave:**
  - Standard library first.
  - Read-only unless the script's purpose is to write files; any written files go to a named output folder, never over existing code without a `--write` flag.
  - Full results go to a file under `backend/scripts/tools/out/` (git-ignored).
  - The terminal shows a short summary of at most 30 lines, which is what you send back.
- **Handoff:** same run card format as above, usually with just steps 3, 6 and 8 (command, success check, what to send back).
- **Cleanup:** one-off scripts are deleted once their result is used. Reusable ones stay and are listed in `docs/runbook/README.md`.

Run cards are also saved in `docs/runbook/` (one file per step, numbered in section 5.4 order), so the group can repeat any step later and cite it in the methodology.

### 5.1 One-time setup on the ASUS (Week 1)

- **System:** Ubuntu 24.04 dual boot (recommended for speed and stability) or Windows 11 with WSL2.
- **GPU software:** NVIDIA driver, plus PyTorch with CUDA from the official install selector.
- **Environment:** `python -m venv .venv-train`, then `pip install -r requirements-train.txt`.
- **Check:** `python -m app.cli lm-doctor` prints the GPU name, memory, CUDA and bfloat16 support, free disk, and a 10-second speed check.
- **Power:**
  - Performance mode in Armoury Crate (or the Linux equivalent).
  - Plugged in, on a cooling pad.
  - Sleep and automatic updates paused during runs.

### 5.2 What you see during a run

- **Terminal line, refreshed every few seconds:** step, loss, learning rate, tokens per second, time left, GPU memory, GPU temperature when available.
- **Samples:**
  - Every 1,000 steps, the model's output on fixed examples. During pretraining: filling in blanks in a textbook sentence. During fine-tuning: questions for 3 fixed passages.
  - You watch it go from nonsense to real questions.
- **Charts:** `tensorboard --logdir runs`, opened in the browser.
- **Files in `runs/<run>/`:** `config.json`, `git_commit.txt`, `metrics.csv`, `samples.md`, checkpoints.

### 5.3 Safety for long runs

- A checkpoint every 30 minutes; the last 3 and the best are kept.
- Ctrl+C saves a checkpoint before exiting. `--resume runs/<run>` continues from the same step with the same data order.
- If the loss becomes NaN or jumps sharply, the run stops itself. The runbook step is to resume from the last good checkpoint with half the learning rate.
- Low-disk check before every checkpoint.

### 5.4 Order of runs

1. `corpus-download`, then `corpus-build`, then `corpus-report`. Mostly network and CPU; overnight. Also `qa-data-download`; a few minutes. RACE may need you to accept its terms in the browser first; the run card says where to put the file.
2. `tokenizer-train`. About an hour on CPU.
3. `lm-benchmark`. About 10 minutes; measures each size; apply rule G1.
4. `lm-pretrain`. Days; check samples once or twice a day.
5. `lm-finetune` stage 1 (pretrained), stage 1 with `--init random` (ablation), then stage 2 on EduQG. Hours each.
6. `qg-lstm-train` on the Mac, in parallel.
7. `lm-eval` for all models. Writes `evaluation/results/automatic.json` and `.md`.
8. `lm-dapt`, then `lm-finetune` stage 1 and stage 2 again.
9. `qgen-generate --split dev`. Candidates for grading.
10. `ranker-train` after grading. Seconds.
11. `model-freeze --version 1.0`. Copies the chosen files to `models/qgen/1.0/` with hashes and a model card.

## 6. Generation pipeline (`app/qgen/learned/`)

- **`passages.py`:** split each lesson into passages of at most 400 tokens along the Phase 2 structure (headings, slides), keeping the section path.
- **`answers.py`:** answer candidates from the `ae:` task, plus template key terms as extra candidates. Remove duplicates and candidates longer than 8 words.
- **`questions.py`:** the `qg:` task with beam search (beam 4, no repeated 3-word sequences, at most 40 tokens), keeping the top 2.
- **`roundtrip.py`:** the `qa:` task answers each question from the passage. Keep the question only if:
  - the word overlap (F1) with the intended answer is at or above a threshold set on development lessons (Alberti et al. 2019);
  - the answer appears in the passage.
- **`distractors.py`:**
  - The `dg:` task proposes 6 candidates.
  - Filters: not equal to or containing the answer, not a duplicate, similar length, not "all/none of the above".
  - If fewer than 3 survive, fill from the template method (sibling terms in the lesson).
- **`gate.py`:**
  - The ranker score with a cut-off set on development data.
  - Caps per sentence and per section.
  - Near-duplicate removal (MinHash).
- **Stored per question:** `generator` (learned, template), `model_version`, source passage and sentence, intended answer, round-trip F1, model score, ranker score.
- **Server speed:**
  - Runs on CPU in the Phase 6 generation job.
  - Optional int8 dynamic quantization if a lesson takes more than 2 minutes.
  - Time limit per lesson; templates fill in if the limit is hit.
- **CLI:** `qgen-generate --file lesson.pdf` prints questions with sources, for inspection.

## 7. Product changes (Phase 6 with the learned generator)

- **Migration on `Question`:** the roadmap fields plus `generator`, `model_version`, `roundtrip_f1`, `model_score`. HIGH risk: forward and backward migration, draft PR.
- **Order per lesson:** learned questions first; templates fill topics that end with fewer than 5 questions.
- **Model registry:**
  - `models/qgen/<version>/` holds the tokenizer, weights and model card with hashes.
  - The server checks the hashes at startup and refuses a mismatch.
  - CPU-only PyTorch in the deploy image (Phase 10).
- **Learning after launch:**
  - Reports and item statistics are added to the labeled set. For example, students with high mastery often missing the same question is a sign of a wrong key.
  - You run `ranker-train` again. The new ranker is promoted only if its development score does not drop.
  - The transformer itself is not retrained on the server.

## 8. Evaluation (replaces roadmap Phase 5)

### 8.1 Automatic (on public test sets; you run `lm-eval`)

- **Question writing:** BLEU-4, ROUGE-L and METEOR on the SQuAD Du et al. test split. Compared:
  - our transformer with pretraining;
  - the same without pretraining;
  - stage 1 only versus stage 1 plus stage 2;
  - the same with and without domain adaptation;
  - our LSTM;
  - the published Du et al. (2017) figure, BLEU-4 about 12.
- **Educational questions:** the same metrics on our EduQG test split (educator-written textbook questions). For this thesis it is the more relevant automatic score; it is reported next to SQuAD.
- **Answer extraction:** precision and recall against SQuAD answers.
- **Question answering:** exact match and F1 on SQuAD development.
- **Wrong choices:** overlap with human wrong choices on the SciQ, RACE and EduQG test sets (reported, but human grading decides).
- **Statistics:** paired bootstrap confidence intervals for every comparison.

### 8.2 Human grading (the real result)

- **Criteria (yes or no, from the roadmap):**
  - answer key correct;
  - answerable from the lesson;
  - clearly worded;
  - wrong choices plausible.
- **Development grading (Week 6-7):** about 1,200 questions from the transformer pipeline on development lessons.
  - One rater each, with 20% double-graded for agreement.
  - Trains the ranker and sets the thresholds.
- **Held-out grading (Week 8-9):** three systems on the frozen held-out lessons: templates, LSTM, final transformer pipeline.
  - 150 questions each, mixed and shuffled so raters do not know the source.
  - Two raters each.
- **Effort:** about 25 to 30 hours across the group.
- **Reported:**
  - rates with Wilson 95% intervals;
  - Cohen's kappa;
  - coverage (questions per 1,000 words, share of topics reaching 5 questions);
  - system comparisons with bootstrap resampling by lesson.
- **Targets (from the roadmap; confirm before Week 8):**
  - key correct at least 90%, with lower bound at least 85%;
  - overall acceptable at least 70%;
  - kappa at least 0.6.

### 8.3 Decision gates

- **G1 (end of Week 2):** model size from the measured benchmark (section 4.3).
- **G2 (end of Week 5):** the pretrained model must beat the no-pretraining model and the LSTM on SQuAD BLEU-4 with a confidence interval that excludes zero.
  - If not, look for bugs first (data, masking, learning rate) and retry once.
  - If it still fails, ship the best of the three and report it honestly.
- **G3 (end of Week 7):** on development lessons, after filters, estimated key-correct of at least 90% while at least 60% of topics still reach 5 questions.
  - If not, raise thresholds and let templates cover the gap.
- **G4 (Week 9):** held-out targets decide what is enabled in the pilot. A system that misses them is reported, not hidden.

## 9. Timeline (13 weeks)

Owners: **agent** (code, tests on toy data, a run card for every step you own), **you** (every step in section 5.0), **group** (lessons, grading, approvals).

- **Week 1 (Nov 30 - Dec 6):**
  - Agent: `app/lm` core, corpus CLIs, `lm-doctor`, `lm-benchmark`, unit tests.
  - You: ASUS setup, `corpus-download` overnight.
  - Group: submit the pilot ethics and adviser request now (it is the slowest item); keep collecting gold lessons. At least 20 lessons in at least 4 subjects are needed by Week 5.
- **Week 2 (Dec 7 - 13):**
  - You: `corpus-build`, `tokenizer-train`, `lm-benchmark` (gate G1), start `lm-pretrain`.
  - Agent: task loaders, metrics, LSTM baseline, trimmed templates; Phase 8 RL work.
- **Week 3 (Dec 14 - 20):**
  - You: watch pretraining, resume if interrupted.
  - Agent: generation pipeline, grading export and import; Phase 9 accounts.
- **Weeks 4-5 (Dec 21 - Jan 3, holidays, also buffer):**
  - You: `lm-finetune` stage 1 both ways, stage 2 on EduQG, `qg-lstm-train`, `lm-eval` (gate G2).
- **Week 6 (Jan 4 - 10):**
  - You: `lm-dapt`, re-fine-tune, `qgen-generate --split dev`.
  - Group: start development grading.
  - Agent: Phase 6 integration, model registry.
- **Week 7 (Jan 11 - 17):**
  - Group: finish development grading.
  - You: `ranker-train`, thresholds, `model-freeze --version 1.0` (gate G3).
- **Week 8 (Jan 18 - 24):**
  - You: generate held-out sets for the three systems.
  - Group: blind held-out grading.
  - Agent: Phase 10 deploy work, results report script.
- **Week 9 (Jan 25 - 31):**
  - Results and gate G4.
  - Deploy to the server; Phase 11 pilot tooling; consent wording.
- **Weeks 10-12 (Feb 1 - 21):** pilot for 3 weeks; write Chapters 3 and 4 alongside; OCR only if time allows.
- **Week 13 (Feb 22 - 28):** `pilot-report`, final numbers, buffer.

The critical path is corpus, then pretraining, then fine-tuning, then grading, then the pilot. A late ethics approval shortens the pilot, not the model work.

## 10. Code layout and commands

- **`app/lm/`:**
  - `config.py` (dataclass configs loaded from JSON);
  - `tokenizer.py`;
  - `model.py`;
  - `noise.py` (span corruption);
  - `data.py` (shards, task mixtures, batching);
  - `train.py` (shared loop: mixed precision, accumulation, checkpoints, resume, progress, samples, TensorBoard);
  - `generate.py` (beam search);
  - `metrics.py`;
  - `lstm.py` (baseline).
- **Corpus (built):** reuses `app/datasets/` from Phase 3: `wikidump.py` (Wikipedia Parquet download and conversion), `pretext.py` (cleaning, dedupe, gold filter), `corpus.py` (gold overlap, license manifest), `http.py` (resumable downloads with retries). Tokenizer sample and shards are in `app/lm/shards.py`.
- **`app/qgen/learned/`:** section 6. **`app/qgen/templates/`:** trimmed Phase 4.
- **`configs/`:** `pretrain_small.json`, `pretrain_tiny.json`, `finetune_stage1.json`, `finetune_stage2_eduqg.json`, `dapt.json`, `lstm.json`.
- **Git-ignored folders:** `runs/`, `models/`, `data/corpus/` (large files). `models/qgen/<version>/MODEL_CARD.md` and the hash list are committed.
- **`requirements-train.txt`:** torch, sentencepiece, numpy, pyarrow, tensorboard now; sacrebleu, rouge-score, scikit-learn are added with the evaluation code. The server keeps a CPU-only torch and sentencepiece for inference.
- **CLI:** training commands are a separate entry point, `python -m app.lm <command>` ([app/lm/__main__.py](student-athlete/backend/app/lm/__main__.py)), so the server and `app/cli.py` never import torch or pyarrow. The `lm-` prefix is dropped, so `lm-pretrain` in this plan is `python -m app.lm pretrain`.
  - Built (Week 1): `doctor`, `wiki-download`, `corpus-build`, `corpus-report`, `tokenizer-train`, `corpus-shards`, `benchmark`, `pretrain`. `corpus-download` is split into `python -m app.cli fetch-corpus --openstax --treebanks` plus `wiki-download`; the shard step is its own command after `tokenizer-train`.
  - Later: `qa-data-download`, `finetune`, `dapt`, `qg-lstm-train`, `eval`, `qgen-generate`, `grading-export`, `grading-import`, `ranker-train`, `model-freeze`.
- **Run cards:** [docs/runbook/](student-athlete/docs/runbook/README.md), cards 01 to 07 written in Week 1.
- **Unit tests (agent runs, toy data only):**
  - tokenizer round trip;
  - attention masks (padding, decoder cannot see the future);
  - span corruption keeps every token exactly once across input and target;
  - checkpoint save and load gives identical outputs;
  - resume continues at the same step;
  - beam search is deterministic;
  - a 20-example overfit check on CPU in under 10 seconds;
  - pipeline property checks (key in passage, wrong choices never equal the key);
  - contamination filter catches a planted overlap.

## 11. Risks and fallbacks

- **Out of GPU memory on 4 GB:** smaller micro-batch, gradient checkpointing, or the tiny size.
- **Pretraining takes too long:** rule G1 cuts tokens or size. Even a shorter run is a valid thesis result, reported as such.
- **Laptop heat, sleep or crashes:** 30-minute checkpoints and resume.
- **Domain shift (Wikipedia versus slides):** domain adaptation, textbook up-weighting, and held-out lessons measure the real effect.
- **Wrong keys:** round-trip check, ranker, report button with BKT replay, and the measured key-correct rate shown in the app.
- **Model invents facts in a question:** grading catches it; the explanation always shows the source sentence.
- **Grading delays:** grading is on the critical path. Book the group's hours for Weeks 6 to 9 now.
- **Licenses:** SciQ and RACE are non-commercial. Fine for the thesis; stated in the model card.
- **Holidays:** Weeks 4 and 5 are deliberately light and serve as buffer.

## 12. For the thesis document

- **New objective:** develop and evaluate a question generator built on a transformer pretrained from scratch by the proponents on consumer hardware.
- **Methodology additions:**
  - corpus and licenses;
  - tokenizer;
  - architecture;
  - pretraining and fine-tuning settings;
  - hardware and training time;
  - ablations;
  - human evaluation protocol.
- **Figures from your runs:** TensorBoard loss curves, sample outputs at different steps, the ablation table, held-out grading results.
- **Literature to add:**
  - Vaswani et al. (2017), Transformer;
  - Raffel et al. (2020), T5 and span corruption;
  - Kudo and Richardson (2018), SentencePiece;
  - Su et al. (2021), RoPE;
  - Hoffmann et al. (2022), compute-optimal training;
  - Gururangan et al. (2020), domain-adaptive pretraining;
  - Du, Shao and Cardie (2017), "Learning to Ask";
  - Zhou et al. (2017), NQG++;
  - See, Liu and Manning (2017), pointer-generator;
  - Rajpurkar et al. (2016), SQuAD;
  - Welbl, Liu and Gardner (2017), SciQ;
  - Lai et al. (2017), RACE;
  - Gao et al. (2019), distractor generation on RACE;
  - Liang et al. (2018), distractor ranking;
  - Alberti et al. (2019), round-trip consistency;
  - Heilman and Smith (2010), question ranking;
  - Hadifar et al. (2023), EduQG, educator-written textbook questions.

## 13. Your group's tasks

- **Now:** pilot ethics and adviser request; book grading hours for Weeks 6 to 9.
- **By Week 5:** at least 20 gold lessons in at least 4 subjects, manifest filled, split made.
- **Week 1:** ASUS setup and the doctor check.
- **Weeks 1 to 7:** start and watch every training run (section 5.4).
- **Before Week 8:** confirm the targets in section 8.2.
- **Confirm now:**
  - SciQ and RACE non-commercial licenses are acceptable;
  - EduQG's repository license allows this use (checked during `qa-data-download`);
  - your adviser accepts the new objective.
