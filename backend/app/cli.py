"""Maintenance commands: python -m app.cli <command>."""

import argparse
import base64
import csv
import json
import hashlib
import hmac
import re
import sys
import time
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from sqlalchemy import delete, select

from app.core.config import BACKEND_DIR, get_settings, require_secret_key
from app.core.db import SessionLocal
from app.core.migrations import upgrade_to_head
from app.datasets import corpus, openstax, sources, treebank, wikipedia
from app.evaluation import gold, outline
from app.ml import experiment
from app.ml.qlearning import APP_ALPHA
from app.ml.simulator import pretrain, run_and_save
from app.models import Material, QCell, Question, QuestionReport, Recommendation, Response, User
from app.services.assessment import recalc_all_mastery
from app.services.ingestion import extract_material, extractable
from app.services.seed import import_questions_csv, seed_samples

DEFAULT_SIMULATION_PATH = BACKEND_DIR / "results" / "simulation_results.json"
RESULTS_DIR = BACKEND_DIR / "results"


def _b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def cmd_migrate(_args: argparse.Namespace) -> None:
    upgrade_to_head()
    print("Database schema is up to date.")


def cmd_seed_samples(_args: argparse.Namespace) -> None:
    upgrade_to_head()
    with SessionLocal() as db:
        report = seed_samples(db)
    print(f"Sample content: {report.subjects} subjects, {report.topics} topics, {report.questions} questions added "
          f"({report.skipped_duplicates} already present).")


def cmd_import_questions(args: argparse.Namespace) -> None:
    upgrade_to_head()
    with SessionLocal() as db:
        report = import_questions_csv(db, Path(args.file))
    if report.errors:
        print("Import failed. Nothing was saved:")
        for error in report.errors[:50]:
            print(f"  {error}")
        sys.exit(1)
    print(f"Imported {report.questions} questions ({report.topics} new topics, {report.subjects} new subjects, "
          f"{report.skipped_duplicates} duplicates skipped).")


def cmd_pretrain(args: argparse.Namespace) -> None:
    """Warm-start the shared Q-table by simulating learners. The result reflects ASSUMED dynamics only."""
    upgrade_to_head()
    learner = pretrain(students=args.students)
    with SessionLocal() as db:
        for (state, action), q_value in learner.q.items():
            cell = db.get(QCell, (state, action))
            visits = learner.visits.get((state, action), 0)
            if cell is None:
                db.add(QCell(state=state, action=action, q_value=q_value, visits=visits))
            else:
                cell.q_value, cell.visits = q_value, visits
        db.commit()
    print(f"Pretrained {len(learner.q)} state-action values from {args.students} simulated students.")


def cmd_reset_q(args: argparse.Namespace) -> None:
    """Replace the shared Q-table with one pretrained with the settings the app runs (simulated students only)."""
    upgrade_to_head()
    with SessionLocal() as db:
        existing = len(db.scalars(select(QCell)).all())
        if not args.yes:
            print(f"This deletes all {existing} Q-table entries and pretrains a new table from {args.students} "
                  "simulated students. Back up the database first, then run again with --yes.")
            return
        variant = experiment.Variant("app", alpha=APP_ALPHA, shrinking_exploration=True)
        learner = experiment.pretrain(variant, repeat=0, students=args.students)
        db.execute(delete(QCell))
        for (state, action), q_value in learner.q.items():
            db.add(QCell(state=state, action=action, q_value=q_value, visits=learner.visits.get((state, action), 0)))
        db.commit()
    print(f"Deleted {existing} Q-table entries. Pretrained {len(learner.q)} new ones from {args.students} "
          f"simulated students (learning rate {APP_ALPHA}, shrinking exploration).")


def cmd_recalc_mastery(args: argparse.Namespace) -> None:
    """Recalculate stored mastery with the current BKT rules (guess rate = 1 / number of choices)."""
    upgrade_to_head()
    with SessionLocal() as db:
        changes = recalc_all_mastery(db)
        moved = [(before, after) for before, after in changes if abs(after - before) > 1e-9]
        if args.yes:
            db.commit()
        else:
            db.rollback()
    print(f"{len(changes)} student-topic mastery values checked, {len(moved)} change.")
    if moved:
        biggest = max(moved, key=lambda pair: abs(pair[1] - pair[0]))
        print(f"Largest change: {biggest[0]:.1%} -> {biggest[1]:.1%}.")
    if not args.yes:
        print("Nothing was saved. Back up the database first, then run again with --yes.")
    else:
        print("Saved.")


def cmd_make_team(args: argparse.Namespace) -> None:
    """Give a developer account the team role, or take it away. No screen or endpoint can do this."""
    upgrade_to_head()
    email = args.email.strip().lower()
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            print(f"No account with the email {email}. Nothing changed.", file=sys.stderr)
            sys.exit(1)
        user.is_team = not args.remove
        db.commit()
        team = db.scalars(select(User.email).where(User.is_team).order_by(User.email)).all()
    print(f"{email} is {'no longer' if args.remove else 'now'} on the team.")
    print(f"Team accounts ({len(team)}): {', '.join(team) or 'none'}")


def cmd_simulate(args: argparse.Namespace) -> None:
    payload = run_and_save(Path(args.out), students=args.students, pretrain_students=args.pretrain_students)
    print(f"Saved {args.out}")
    for env_name, policies in payload["results"].items():
        print(f"\n[{env_name}] topics gained per study hour (mean +/- 95% CI)")
        for policy, metrics in policies.items():
            gained = metrics["topics_gained_per_study_hour"]
            print(f"  {policy:20s} {gained['mean']:.3f} +/- {gained['ci95']:.3f}")


def cmd_experiment(args: argparse.Namespace) -> None:
    """Compare Q-learning variants with the mastery rule in simulation. Does not touch the app database."""
    settings = experiment.Settings(students=args.students, repeats=args.repeats)
    if args.quick:
        settings = experiment.Settings(students=50, repeats=1, pretrain_students=200)
    started = time.monotonic()
    payload = experiment.run_experiment(settings, progress=lambda text: print(f"  {text}...", file=sys.stderr))
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / "results.json").write_text(json.dumps(payload, indent=2))
    (out / "results.md").write_text(experiment.markdown(payload))
    for line in experiment.summary_lines(payload):
        print(line)
    print(f"Saved {out / 'results.json'} and results.md in {time.monotonic() - started:.0f} s")


def _pseudonym(user_id: int) -> str:
    key = get_settings().secret_key.encode()
    return hmac.new(key, str(user_id).encode(), hashlib.sha256).hexdigest()[:12]


def cmd_export_logs(args: argparse.Namespace) -> None:
    """Export pseudonymized research logs (no emails or names)."""
    require_secret_key(get_settings())
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    with SessionLocal() as db:
        with (out / "recommendations.csv").open("w", newline="") as handle:
            writer = csv.writer(handle)
            writer.writerow(["id", "user", "topic_id", "activity", "state", "q_value", "explored", "epsilon",
                             "available_minutes", "policy", "status", "mastery_before", "mastery_after", "reward",
                             "next_state", "q_value_after", "created_at", "completed_at"])
            for r in db.scalars(select(Recommendation).order_by(Recommendation.id)):
                writer.writerow([r.id, _pseudonym(r.user_id), r.topic_id, r.activity_type, r.state_key, r.q_value,
                                 r.explored, r.epsilon, r.available_minutes, r.policy, r.status, r.mastery_before,
                                 r.mastery_after, r.reward, r.next_state_key, r.q_value_after, r.created_at,
                                 r.completed_at])
        reported = {(r.user_id, r.question_id) for r in db.scalars(select(QuestionReport))}
        with (out / "responses.csv").open("w", newline="") as handle:
            writer = csv.writer(handle)
            writer.writerow(["user", "topic_id", "question_id", "recommendation_id", "context", "correct",
                             "mastery_before", "mastery_after", "created_at", "reported"])
            for r in db.scalars(select(Response).order_by(Response.id)):
                writer.writerow([_pseudonym(r.user_id), r.topic_id, r.question_id, r.recommendation_id, r.context,
                                 r.correct, r.mastery_before, r.mastery_after, r.created_at,
                                 (r.user_id, r.question_id) in reported])
        with (out / "question_reports.csv").open("w", newline="") as handle:
            # The free-text note is left out because it may contain names.
            writer = csv.writer(handle)
            writer.writerow(["user", "topic_id", "question_id", "reason", "created_at"])
            rows = db.execute(
                select(QuestionReport, Question.topic_id)
                .join(Question, Question.id == QuestionReport.question_id)
                .order_by(QuestionReport.id)
            )
            for report, topic_id in rows:
                writer.writerow([_pseudonym(report.user_id), topic_id, report.question_id, report.reason,
                                 report.created_at])
        with (out / "q_table.csv").open("w", newline="") as handle:
            writer = csv.writer(handle)
            writer.writerow(["state", "action", "q_value", "visits"])
            for c in db.scalars(select(QCell).order_by(QCell.state, QCell.action)):
                writer.writerow([c.state, c.action, c.q_value, c.visits])
    print(f"Exported logs to {out}")


def cmd_gen_vapid(args: argparse.Namespace) -> None:
    key = ec.generate_private_key(ec.SECP256R1())
    private = _b64url(key.private_bytes(
        serialization.Encoding.DER, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
    ))
    public = _b64url(key.public_key().public_bytes(
        serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint
    ))
    if not args.write:
        print(f"VAPID_PUBLIC_KEY={public}\nVAPID_PRIVATE_KEY={private}")
        return
    env_path = BACKEND_DIR / ".env"
    text = env_path.read_text() if env_path.exists() else ""
    for name, value in (("VAPID_PUBLIC_KEY", public), ("VAPID_PRIVATE_KEY", private)):
        line = f"{name}={value}"
        text = re.sub(rf"^{name}=.*$", line, text, flags=re.MULTILINE) if re.search(rf"^{name}=", text, re.MULTILINE) else text + f"\n{line}"
    env_path.write_text(text.lstrip("\n") + ("\n" if not text.endswith("\n") else ""))
    print(f"Wrote VAPID keys to {env_path}")


def cmd_gold_check(args: argparse.Namespace) -> None:
    report = gold.validate(gold.read_manifest(Path(args.manifest)))
    for name, counter in report.counts.items():
        print(f"{name}: " + (", ".join(f"{key}={value}" for key, value in sorted(counter.items())) or "none"))
    for warning in report.warnings:
        print(f"warning: {warning}")
    for error in report.errors:
        print(f"error: {error}")
    if report.errors:
        sys.exit(1)
    print("Manifest is valid.")


def cmd_gold_split(args: argparse.Namespace) -> None:
    manifest = Path(args.manifest)
    rows = gold.read_manifest(manifest)
    report = gold.validate(rows)
    if report.errors:
        sys.exit("Fix the manifest first (run gold-check).")
    gold.write_manifest(gold.assign_splits(gold.fill_hashes(rows)), manifest)
    print(f"Assigned splits for {len(rows)} documents in {manifest}")


def cmd_extract_materials(args: argparse.Namespace) -> None:
    upgrade_to_head()
    with SessionLocal() as db:
        query = select(Material)
        if not args.all:
            query = query.where(Material.extraction_status == "pending")
        done = 0
        for material in db.scalars(query).all():
            if extractable(material):
                extract_material(db, material)
                db.commit()
                done += 1
    print(f"Extracted text for {done} materials.")


def cmd_eval_outline(args: argparse.Namespace) -> None:
    result = outline.evaluate(gold.read_manifest(Path(args.manifest)), args.split)
    out = Path(args.out) if args.out else RESULTS_DIR / f"outline_{args.split}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=2))
    print(f"{result['documents']} syllabi: precision {result['micro_precision']:.2f}, "
          f"recall {result['micro_recall']:.2f}, F1 {result['micro_f1']:.2f}. Written to {out}")


def _update_corpus_manifest(entries: list[dict]) -> None:
    manifest = corpus.update_manifest(entries)
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    (RESULTS_DIR / "corpus_sources.json").write_text(json.dumps(manifest, indent=2))


def cmd_fetch_corpus(args: argparse.Namespace) -> None:
    entries: list[dict] = []
    if args.treebanks:
        entries += treebank.fetch_treebanks()
    if args.openstax:
        for repo in sources.OPENSTAX_REPOS:
            entries += openstax.fetch_repo(repo)
            print(f"OpenStax {repo}: done")
    if args.wikipedia:
        entries.append(wikipedia.fetch_articles(args.wikipedia))
    _update_corpus_manifest(entries)
    for entry in entries:
        print(f"{entry['source']}: {entry.get('book') or entry.get('treebank') or entry.get('selection')} "
              f"({entry.get('license')}): {entry.get('words')}")
    cmd_corpus_exclude_gold(args)


def cmd_corpus_exclude_gold(_args: argparse.Namespace) -> None:
    texts = corpus.gold_lesson_texts()
    exclusions = corpus.compute_exclusions(texts)
    corpus.save_exclusions(exclusions)
    print(f"Gold lessons: {len(texts)}. Excluded corpus documents: {len(exclusions['documents'])}, "
          f"documents with excluded paragraphs: {len(exclusions['paragraphs'])}.")


def main() -> None:
    parser = argparse.ArgumentParser(prog="app.cli")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("migrate").set_defaults(func=cmd_migrate)
    sub.add_parser("seed-samples").set_defaults(func=cmd_seed_samples)
    imp = sub.add_parser("import-questions")
    imp.add_argument("file")
    imp.set_defaults(func=cmd_import_questions)
    pre = sub.add_parser("pretrain")
    pre.add_argument("--students", type=int, default=5000)
    pre.set_defaults(func=cmd_pretrain)
    reset_q = sub.add_parser("reset-q", help="replace the Q-table with one pretrained with the app's current settings")
    reset_q.add_argument("--students", type=int, default=experiment.PRETRAIN_STUDENTS)
    reset_q.add_argument("--yes", action="store_true", help="really delete the current table")
    reset_q.set_defaults(func=cmd_reset_q)
    recalc = sub.add_parser("recalc-mastery", help="recalculate stored mastery with the current BKT rules")
    recalc.add_argument("--yes", action="store_true", help="save the recalculated values")
    recalc.set_defaults(func=cmd_recalc_mastery)
    team = sub.add_parser("make-team", help="give an account the team role (developers only)")
    team.add_argument("email")
    team.add_argument("--remove", action="store_true", help="take the team role away")
    team.set_defaults(func=cmd_make_team)
    sim = sub.add_parser("simulate")
    sim.add_argument("--students", type=int, default=2000)
    sim.add_argument("--pretrain-students", type=int, default=5000)
    sim.add_argument("--out", default=str(DEFAULT_SIMULATION_PATH))
    sim.set_defaults(func=cmd_simulate)
    run_exp = sub.add_parser("experiment", help="compare Q-learning variants with the mastery rule (simulation)")
    run_exp.add_argument("--students", type=int, default=2000, help="simulated students per population")
    run_exp.add_argument("--repeats", type=int, default=3, help="pretrained tables per variant")
    run_exp.add_argument("--out", default=str(BACKEND_DIR / "results" / "experiments" / "main"))
    run_exp.add_argument("--quick", action="store_true", help="tiny run to check that everything works")
    run_exp.set_defaults(func=cmd_experiment)
    exp = sub.add_parser("export-logs")
    exp.add_argument("--out", default=str(BACKEND_DIR / "data" / "exports"))
    exp.set_defaults(func=cmd_export_logs)
    for name, func in (("gold-check", cmd_gold_check), ("gold-split", cmd_gold_split)):
        gold_cmd = sub.add_parser(name)
        gold_cmd.add_argument("--manifest", default=str(gold.MANIFEST_PATH))
        gold_cmd.set_defaults(func=func)
    extract = sub.add_parser("extract-materials", help="read text from uploaded materials that have not been read yet")
    extract.add_argument("--all", action="store_true", help="re-read every material")
    extract.set_defaults(func=cmd_extract_materials)
    evaluate_outline = sub.add_parser("eval-outline", help="compare syllabus topic proposals with hand-marked outlines")
    evaluate_outline.add_argument("--manifest", default=str(gold.MANIFEST_PATH))
    evaluate_outline.add_argument("--split", choices=gold.SPLITS, default="dev")
    evaluate_outline.add_argument("--out")
    evaluate_outline.set_defaults(func=cmd_eval_outline)
    fetch_corpus = sub.add_parser("fetch-corpus", help="download treebanks and the background corpus")
    fetch_corpus.add_argument("--treebanks", action="store_true")
    fetch_corpus.add_argument("--openstax", action="store_true")
    fetch_corpus.add_argument("--wikipedia", type=int, default=0, help="number of vital articles to fetch")
    fetch_corpus.set_defaults(func=cmd_fetch_corpus)
    sub.add_parser("corpus-exclude-gold", help="remove gold lessons from the corpus").set_defaults(func=cmd_corpus_exclude_gold)
    vapid = sub.add_parser("gen-vapid")
    vapid.add_argument("--write", action="store_true", help="write keys into backend/.env")
    vapid.set_defaults(func=cmd_gen_vapid)
    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
