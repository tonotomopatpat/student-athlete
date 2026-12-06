# Student-athlete study assistant

Undergraduate thesis project for student-athletes at Arellano University. The app schedules study around classes and training, tracks mastery per topic (Bayesian Knowledge Tracing), recommends what to study next (Q-learning), and quizzes students with questions from our own question generator: an encoder-decoder transformer trained from scratch, with no AI APIs and no pretrained weights.

## Run it

- First time and every day: [docs/guides/start-the-app.md](docs/guides/start-the-app.md)
- After code changes: [docs/guides/see-your-changes.md](docs/guides/see-your-changes.md)

## Where things live

| Path | What |
|---|---|
| `backend/` | FastAPI app (`app/`), database migrations (`migrations/`), tests (`tests/`) |
| `backend/app/lm/` | The question generator's transformer and training (`python -m app.lm`) |
| `backend/results/` | Saved results the thesis cites ([README](backend/results/README.md)) |
| `frontend/` | React, Vite and TypeScript app |
| [docs/HANDOFF.md](docs/HANDOFF.md) | Where the project stands: decisions and next steps |
| [docs/features/](docs/features/README.md) | App features, one file each, with their status |
| [docs/plans/](docs/plans/learned-generator.md) | Question generator plan (main plan) and the app roadmap |
| [docs/runbook/](docs/runbook/README.md) | Run cards for every step a person runs (training, migrations, experiments) |
| `docs/instruments/` | Thesis instruments (needs-assessment questionnaire) |

## License

See [LICENSE](LICENSE).
