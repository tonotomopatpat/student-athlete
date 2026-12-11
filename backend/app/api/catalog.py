from fastapi import APIRouter

from app.api.deps import CurrentUser, DbSession
from app.schemas import SubjectDetailOut, SubjectIn, SubjectOut, SubjectPatch, TopicIn, TopicOrderIn, TopicOut
from app.services import catalog, content
from app.services.categories import known_categories

router = APIRouter(tags=["catalog"])


@router.get("/subjects", response_model=list[SubjectOut])
def list_subjects(user: CurrentUser, db: DbSession) -> list[SubjectOut]:
    return catalog.list_subjects(db, user)


@router.get("/overview", response_model=list[SubjectDetailOut])
def overview(user: CurrentUser, db: DbSession) -> list[SubjectDetailOut]:
    """Enrolled subjects with their topics and the student's status on each."""
    return catalog.overview(db, user)


@router.post("/subjects", response_model=SubjectDetailOut, status_code=201)
def create_subject(payload: SubjectIn, user: CurrentUser, db: DbSession) -> SubjectDetailOut:
    return catalog.subject_detail(db, user, catalog.create_subject(db, user, payload))


@router.get("/categories", response_model=list[str])
def list_categories(user: CurrentUser, db: DbSession) -> list[str]:
    return known_categories(db, user)


@router.patch("/subjects/{subject_id}", response_model=SubjectDetailOut)
def update_subject(subject_id: int, payload: SubjectPatch, user: CurrentUser, db: DbSession) -> SubjectDetailOut:
    return catalog.subject_detail(db, user, catalog.update_subject(db, user, subject_id, payload))


@router.put("/subjects/{subject_id}/topics/order", response_model=SubjectDetailOut)
def reorder_topics(subject_id: int, payload: TopicOrderIn, user: CurrentUser, db: DbSession) -> SubjectDetailOut:
    return catalog.subject_detail(db, user, catalog.reorder_topics(db, user, subject_id, payload.topic_ids))


@router.get("/subjects/{subject_id}", response_model=SubjectDetailOut)
def get_subject(subject_id: int, user: CurrentUser, db: DbSession) -> SubjectDetailOut:
    return catalog.subject_detail(db, user, content.get_visible_subject(db, user, subject_id))


@router.delete("/subjects/{subject_id}", status_code=204)
def delete_subject(subject_id: int, user: CurrentUser, db: DbSession) -> None:
    catalog.delete_subject(db, user, subject_id)


@router.post("/subjects/{subject_id}/enroll", response_model=SubjectOut)
def enroll_subject(subject_id: int, user: CurrentUser, db: DbSession) -> SubjectOut:
    return catalog.subject_out(db, user, catalog.enroll(db, user, subject_id), True)


@router.delete("/subjects/{subject_id}/enroll", response_model=SubjectOut)
def unenroll_subject(subject_id: int, user: CurrentUser, db: DbSession) -> SubjectOut:
    return catalog.subject_out(db, user, catalog.unenroll(db, user, subject_id), False)


@router.post("/subjects/{subject_id}/topics", response_model=TopicOut, status_code=201)
def create_topic(subject_id: int, payload: TopicIn, user: CurrentUser, db: DbSession) -> TopicOut:
    return catalog.topic_out(db, user, catalog.create_topic(db, user, subject_id, payload.name))


@router.delete("/topics/{topic_id}", status_code=204)
def delete_topic(topic_id: int, user: CurrentUser, db: DbSession) -> None:
    catalog.delete_topic(db, user, topic_id)


@router.patch("/topics/{topic_id}", response_model=TopicOut)
def rename_topic(topic_id: int, payload: TopicIn, user: CurrentUser, db: DbSession) -> TopicOut:
    return catalog.topic_out(db, user, catalog.rename_topic(db, user, topic_id, payload.name))


@router.get("/topics/{topic_id}", response_model=TopicOut)
def get_topic(topic_id: int, user: CurrentUser, db: DbSession) -> TopicOut:
    return catalog.topic_out(db, user, content.get_visible_topic(db, user, topic_id))
