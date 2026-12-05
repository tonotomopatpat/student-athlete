from typing import Annotated

from fastapi import APIRouter, File, UploadFile
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession
from app.core.errors import ApiError, bad_request, not_found
from app.ml.bkt import is_mastered
from app.models import Question, QuestionReport, Topic, TopicMastery, User
from app.schemas import (
    BulkResult,
    QuestionBulkIn,
    QuestionIn,
    QuestionOwnOut,
    ReportedQuestionOut,
    ReportIn,
    ReportOut,
)
from app.services import assessment, content
from app.services.question_import import parse_bulk_text, parse_csv

router = APIRouter(tags=["questions"])

MAX_CSV_BYTES = 512 * 1024


def _save(db: DbSession, user_id: int, topic_id: int, items: list[QuestionIn]) -> int:
    existing = {
        q.lower()
        for q in db.scalars(
            select(Question.text).where(Question.topic_id == topic_id, Question.owner_id == user_id)
        ).all()
    }
    created = 0
    for item in items:
        if item.text.lower() in existing:
            continue
        existing.add(item.text.lower())
        db.add(
            Question(
                topic_id=topic_id,
                owner_id=user_id,
                text=item.text,
                choices=item.choices,
                correct_index=item.correct_index,
                explanation=item.explanation,
            )
        )
        created += 1
    db.commit()
    return created


@router.get("/topics/{topic_id}/my-questions", response_model=list[QuestionOwnOut])
def my_questions(topic_id: int, user: CurrentUser, db: DbSession) -> list[Question]:
    topic = content.get_visible_topic(db, user, topic_id)
    return list(
        db.scalars(
            select(Question).where(Question.topic_id == topic.id, Question.owner_id == user.id).order_by(Question.id)
        ).all()
    )


@router.post("/topics/{topic_id}/questions", response_model=BulkResult, status_code=201)
def add_question(topic_id: int, payload: QuestionIn, user: CurrentUser, db: DbSession) -> BulkResult:
    topic = content.get_visible_topic(db, user, topic_id)
    created = _save(db, user.id, topic.id, [payload])
    return BulkResult(created=created, errors=[] if created else ["You already added this question."])


@router.post("/topics/{topic_id}/questions/bulk", response_model=BulkResult, status_code=201)
def add_questions_bulk(topic_id: int, payload: QuestionBulkIn, user: CurrentUser, db: DbSession) -> BulkResult:
    topic = content.get_visible_topic(db, user, topic_id)
    questions, errors = parse_bulk_text(payload.text)
    if errors and not questions:
        raise ApiError(422, "no_valid_questions", "; ".join(errors[:5]))
    return BulkResult(created=_save(db, user.id, topic.id, questions), errors=errors)


@router.post("/topics/{topic_id}/questions/csv", response_model=BulkResult, status_code=201)
async def add_questions_csv(
    topic_id: int, user: CurrentUser, db: DbSession, file: Annotated[UploadFile, File()]
) -> BulkResult:
    topic = content.get_visible_topic(db, user, topic_id)
    raw = await file.read(MAX_CSV_BYTES + 1)
    if len(raw) > MAX_CSV_BYTES:
        raise bad_request("file_too_large", "CSV files must be 512 KB or smaller.")
    questions, errors = parse_csv(raw)
    if errors and not questions:
        raise ApiError(422, "no_valid_questions", "; ".join(errors[:5]))
    return BulkResult(created=_save(db, user.id, topic.id, questions), errors=errors)


@router.delete("/questions/{question_id}", status_code=204)
def delete_question(question_id: int, user: CurrentUser, db: DbSession) -> None:
    question = db.scalar(select(Question).where(Question.id == question_id, Question.owner_id == user.id))
    if question is None:
        raise not_found("Question")
    topic = db.get(Topic, question.topic_id)
    db.delete(question)
    db.flush()
    # Deleting a question removes its answers, so mastery has to be rebuilt without them.
    studied = db.scalar(
        select(TopicMastery.id).where(TopicMastery.user_id == user.id, TopicMastery.topic_id == topic.id)
    )
    if studied:
        assessment.replay_mastery(db, user, topic)
    db.commit()


def _reportable(db: DbSession, user: User, question_id: int) -> tuple[Question, Topic]:
    question = db.scalar(select(Question).where(Question.id == question_id, content.visible_question_filter(user)))
    if question is None:
        raise not_found("Question")
    return question, content.get_visible_topic(db, user, question.topic_id)


def _my_report(db: DbSession, user: User, question_id: int) -> QuestionReport | None:
    return db.scalar(
        select(QuestionReport).where(QuestionReport.user_id == user.id, QuestionReport.question_id == question_id)
    )


def _replayed(db: DbSession, user: User, question: Question, topic: Topic) -> ReportOut:
    mastery = assessment.replay_mastery(db, user, topic)
    db.commit()
    return ReportOut(
        question_id=question.id,
        topic_id=topic.id,
        mastery=mastery.p_mastery,
        mastered=is_mastered(mastery.p_mastery),
    )


@router.post("/questions/{question_id}/report", response_model=ReportOut)
def report_question(question_id: int, payload: ReportIn, user: CurrentUser, db: DbSession) -> ReportOut:
    question, topic = _reportable(db, user, question_id)
    report = _my_report(db, user, question.id)
    if report is None:
        report = QuestionReport(user_id=user.id, question_id=question.id)
        db.add(report)
    report.reason, report.note = payload.reason, payload.note
    return _replayed(db, user, question, topic)


@router.delete("/questions/{question_id}/report", response_model=ReportOut)
def undo_report(question_id: int, user: CurrentUser, db: DbSession) -> ReportOut:
    question, topic = _reportable(db, user, question_id)
    report = _my_report(db, user, question.id)
    if report is None:
        raise not_found("Report")
    db.delete(report)
    return _replayed(db, user, question, topic)


@router.get("/topics/{topic_id}/reported-questions", response_model=list[ReportedQuestionOut])
def reported_questions(topic_id: int, user: CurrentUser, db: DbSession) -> list[ReportedQuestionOut]:
    topic = content.get_visible_topic(db, user, topic_id)
    rows = db.execute(
        select(Question.id, Question.text, QuestionReport.reason)
        .join(QuestionReport, QuestionReport.question_id == Question.id)
        .where(Question.topic_id == topic.id, QuestionReport.user_id == user.id)
        .order_by(QuestionReport.id)
    ).all()
    return [ReportedQuestionOut(question_id=row.id, text=row.text, reason=row.reason) for row in rows]
