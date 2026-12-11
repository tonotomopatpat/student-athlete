from datetime import datetime, timedelta

from fastapi import APIRouter, Query
from sqlalchemy import func, select

from app.api.deps import CurrentUser, DbSession
from app.ml.bkt import guess_rate, is_mastered, trace
from app.core.errors import bad_request
from app.models import Question, Recommendation, Response, Subject, Topic, TopicMastery
from app.schemas import MasteryPoint, ProgressHistoryOut, ProgressTopicOut, StudyDoneOut
from app.services import content, recommender

router = APIRouter(prefix="/progress", tags=["progress"])


@router.get("", response_model=list[ProgressTopicOut])
def progress(user: CurrentUser, db: DbSession) -> list[ProgressTopicOut]:
    rows = db.execute(
        select(TopicMastery, Topic, Subject)
        .join(Topic, TopicMastery.topic_id == Topic.id)
        .join(Subject, Topic.subject_id == Subject.id)
        .where(TopicMastery.user_id == user.id, TopicMastery.diagnostic_done.is_(True))
        .order_by(Subject.name, Topic.position)
    ).all()
    correct_by_topic = dict(
        db.execute(
            select(Response.topic_id, func.count(Response.id))
            .where(
                Response.user_id == user.id,
                Response.correct.is_(True),
                Response.question_id.not_in(content.reported_ids(user)),
            )
            .group_by(Response.topic_id)
        ).all()
    )
    return [
        ProgressTopicOut(
            topic_id=topic.id,
            topic_name=topic.name,
            subject_name=subject.name,
            mastery=mastery.p_mastery,
            mastered=is_mastered(mastery.p_mastery),
            responses=mastery.response_count,
            correct=correct_by_topic.get(topic.id, 0),
        )
        for mastery, topic, subject in rows
    ]


@router.get("/topics/{topic_id}", response_model=ProgressHistoryOut)
def history(topic_id: int, user: CurrentUser, db: DbSession, limit: int = Query(default=200, ge=1, le=1000)) -> ProgressHistoryOut:
    topic = content.get_visible_topic(db, user, topic_id)
    rows = db.execute(
        select(Response, Question.choices)
        .join(Question, Question.id == Response.question_id)
        .where(
            Response.user_id == user.id,
            Response.topic_id == topic.id,
            Response.question_id.not_in(content.reported_ids(user)),
        )
        .order_by(Response.id)
    ).all()
    responses = [r for r, _ in rows]
    # Recalculated, not read from the stored rows, so the line ends at the current estimate after a report.
    estimates = trace(
        [r.correct for r in responses],
        content.topic_params(topic),
        guesses=[guess_rate(len(choices)) for _, choices in rows],
    )
    points = [MasteryPoint(at=r.created_at, mastery=p, correct=r.correct) for r, p in zip(responses, estimates)]
    return ProgressHistoryOut(topic_id=topic.id, points=points[-limit:])


STUDY_DONE_MAX_DAYS = 62


@router.get("/study-done", response_model=list[StudyDoneOut])
def study_done(
    user: CurrentUser, db: DbSession, start: datetime = Query(), end: datetime = Query()
) -> list[StudyDoneOut]:
    """Finished (not skipped) activities in [start, end), for the week load chart on Progress (feature 14)."""
    if start.tzinfo or end.tzinfo or end <= start or end - start > timedelta(days=STUDY_DONE_MAX_DAYS):
        raise bad_request("invalid_range", f"Send local times, a positive range of at most {STUDY_DONE_MAX_DAYS} days.")
    rows = db.scalars(
        select(Recommendation)
        .where(
            Recommendation.user_id == user.id,
            Recommendation.status == "completed",
            Recommendation.completed_at >= start,
            Recommendation.completed_at < end,
        )
        .order_by(Recommendation.completed_at)
    ).all()
    return [StudyDoneOut(completed_at=row.completed_at, minutes=recommender.duration_minutes(row)) for row in rows]
