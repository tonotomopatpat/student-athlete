# Results

Saved outputs the thesis cites, kept in git with the code that made them. Each is written by a command, never by hand; rerun the command to replace it.

| File | Written by | Last run | What it is |
|---|---|---|---|
| `corpus_sources.json` | `python -m app.cli fetch-corpus` | Nov 27, 2026 | License manifest of the background corpus sources (treebanks, OpenStax, Wikipedia). |
| `simulation_results.json` | `python -m app.cli simulate` | Nov 25, 2026 | First recommender simulation: random, fixed order, mastery rule and Q-learning on simulated students. |
| `experiments/main/` | `python -m app.cli experiment` ([run card 10](../../docs/runbook/10-recommender-experiment.md)) | Dec 6, 2026 | Recommender experiment: every Q-learning variant against the mastery rule. `results.md` is the thesis table; `results.json` has everything. |

Commands run from `backend/` with `.venv` active. All numbers come from simulated students, not real ones.
