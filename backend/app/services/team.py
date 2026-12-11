"""What the team (the developers) sees: grouped counts, never which student did what."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Question, QuestionReport, Subject, Topic
from app.schemas import TeamReportOut

REASONS = ("wrong_answer", "unclear", "not_in_lesson")


def reported_questions(db: Session) -> list[TeamReportOut]:
    """Reported premade questions, one row per question, most reported first.

    Students' own questions are private and left out: only premade content is the team's to fix.
    """
    rows = db.execute(
        select(QuestionReport.reason, QuestionReport.note, QuestionReport.created_at, Question, Topic.name, Subject.name)
        .join(Question, Question.id == QuestionReport.question_id)
        .join(Topic, Topic.id == Question.topic_id)
        .join(Subject, Subject.id == Topic.subject_id)
        .where(Question.owner_id.is_(None))
        .order_by(QuestionReport.created_at)
    ).all()
    grouped: dict[int, TeamReportOut] = {}
    for reason, note, created_at, question, topic_name, subject_name in rows:
        entry = grouped.get(question.id)
        if entry is None:
            entry = grouped[question.id] = TeamReportOut(
                question_id=question.id,
                text=question.text,
                topic_id=question.topic_id,
                topic_name=topic_name,
                subject_name=subject_name,
                report_count=0,
                reasons={key: 0 for key in REASONS},
                notes=[],
                last_reported_at=created_at,
            )
        entry.report_count += 1
        entry.reasons[reason] += 1
        if note:
            entry.notes.append(note)
        entry.last_reported_at = max(entry.last_reported_at, created_at)
    return sorted(grouped.values(), key=lambda entry: (-entry.report_count, -entry.last_reported_at.timestamp()))
