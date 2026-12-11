"""Requests for premade subjects and topics (feature 4).

A request is one thing ("Subject: Physics 2"); students add their name to it. The team sees one row per
thing with how many students asked, most asked first, and never which students.
"""

from collections import defaultdict

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.clock import now_local
from app.core.errors import conflict, not_found
from app.models import ContentRequest, ContentRequestVote, Subject, Topic, User
from app.schemas import (
    ContentRequestIn,
    ContentRequestOut,
    RequestSuggestionOut,
    TeamRequestPatch,
    TeamRequestsOut,
    TeamTopicGroupOut,
)
from app.services import notify

MAX_WAITING_PER_STUDENT = 10
WAITING = ("open", "planned")


def name_key(name: str) -> str:
    """Lower case with single spaces, so "Physics  2" and "physics 2" are the same request."""
    return " ".join(name.split()).lower()


def request_key(kind: str, name: str, subject_id: int | None) -> str:
    return f"subject:{name_key(name)}" if kind == "subject" else f"topic:{subject_id}:{name_key(name)}"


def _counts(db: Session, request_ids: list[int]) -> dict[int, int]:
    if not request_ids:
        return {}
    rows = db.execute(
        select(ContentRequestVote.request_id, func.count())
        .where(ContentRequestVote.request_id.in_(request_ids))
        .group_by(ContentRequestVote.request_id)
    ).all()
    return dict(rows)


def _subject_names(db: Session, subject_ids: set[int]) -> dict[int, str]:
    if not subject_ids:
        return {}
    return dict(db.execute(select(Subject.id, Subject.name).where(Subject.id.in_(subject_ids))).all())


def _out(requests: list[ContentRequest], counts: dict[int, int], names: dict[int, str]) -> list[ContentRequestOut]:
    return [
        ContentRequestOut(
            id=r.id,
            kind=r.kind,
            name=r.name,
            subject_id=r.subject_id,
            subject_name=names.get(r.subject_id) if r.subject_id else None,
            status=r.status,
            team_note=r.team_note,
            student_count=counts.get(r.id, 0),
            created_at=r.created_at,
            updated_at=r.updated_at,
        )
        for r in requests
    ]


def describe(db: Session, requests: list[ContentRequest]) -> list[ContentRequestOut]:
    counts = _counts(db, [r.id for r in requests])
    names = _subject_names(db, {r.subject_id for r in requests if r.subject_id})
    return _out(requests, counts, names)


def _premade_subject(db: Session, subject_id: int) -> Subject:
    subject = db.get(Subject, subject_id)
    if subject is None or subject.owner_id is not None:
        raise not_found("Subject")
    return subject


def _check_not_in_app(db: Session, payload: ContentRequestIn) -> None:
    key = name_key(payload.name)
    if payload.kind == "topic":
        _premade_subject(db, payload.subject_id)
        names = db.scalars(select(Topic.name).where(Topic.subject_id == payload.subject_id)).all()
        if key in {name_key(n) for n in names}:
            raise conflict("topic_exists", "This subject already has that topic.")
    else:
        names = db.scalars(select(Subject.name).where(Subject.owner_id.is_(None))).all()
        if key in {name_key(n) for n in names}:
            raise conflict("subject_exists", "That subject is already in the app. Find it in Subjects.")


def create(db: Session, user: User, payload: ContentRequestIn) -> ContentRequest:
    """Join the matching request, or start a new one, and add this student's name to it."""
    _check_not_in_app(db, payload)
    key = request_key(payload.kind, payload.name, payload.subject_id)
    request = db.scalar(select(ContentRequest).where(ContentRequest.request_key == key))
    if request is not None and request.status not in WAITING:
        raise conflict("request_decided", f"The team already marked this request {request.status}.")
    if request is not None and db.scalar(
        select(ContentRequestVote.id).where(ContentRequestVote.request_id == request.id, ContentRequestVote.user_id == user.id)
    ):
        raise conflict("already_requested", "You already asked for this.")
    waiting = db.scalar(
        select(func.count())
        .select_from(ContentRequestVote)
        .join(ContentRequest, ContentRequest.id == ContentRequestVote.request_id)
        .where(ContentRequestVote.user_id == user.id, ContentRequest.status.in_(WAITING))
    )
    if waiting >= MAX_WAITING_PER_STUDENT:
        raise conflict(
            "too_many_requests",
            f"You can have up to {MAX_WAITING_PER_STUDENT} open requests. Withdraw one first.",
        )
    if request is None:
        request = ContentRequest(
            kind=payload.kind, name=" ".join(payload.name.split()), request_key=key, subject_id=payload.subject_id
        )
        try:
            with db.begin_nested():
                db.add(request)
        except IntegrityError:
            # Another student started the same request at the same moment: join theirs.
            request = db.scalar(select(ContentRequest).where(ContentRequest.request_key == key))
    try:
        with db.begin_nested():
            db.add(ContentRequestVote(request_id=request.id, user_id=user.id))
    except IntegrityError:
        raise conflict("already_requested", "You already asked for this.")
    db.commit()
    return request


def suggestions(db: Session, user: User, kind: str, subject_id: int | None, query: str) -> list[RequestSuggestionOut]:
    """Waiting requests whose name contains what the student typed, most asked first."""
    key = name_key(query)
    if len(key) < 2:
        return []
    statement = select(ContentRequest).where(
        ContentRequest.kind == kind,
        ContentRequest.status.in_(WAITING),
        func.lower(ContentRequest.name).contains(key, autoescape=True),
    )
    statement = statement.where(
        ContentRequest.subject_id == subject_id if subject_id is not None else ContentRequest.subject_id.is_(None)
    )
    requests = db.scalars(statement).all()
    counts = _counts(db, [r.id for r in requests])
    mine = set(
        db.scalars(
            select(ContentRequestVote.request_id).where(
                ContentRequestVote.user_id == user.id, ContentRequestVote.request_id.in_([r.id for r in requests])
            )
        ).all()
    )
    ranked = sorted(requests, key=lambda r: (-counts.get(r.id, 0), r.created_at))[:5]
    return [
        RequestSuggestionOut(id=r.id, name=r.name, status=r.status, student_count=counts.get(r.id, 0), mine=r.id in mine)
        for r in ranked
    ]


def mine(db: Session, user: User) -> list[ContentRequestOut]:
    requests = db.scalars(
        select(ContentRequest)
        .join(ContentRequestVote, ContentRequestVote.request_id == ContentRequest.id)
        .where(ContentRequestVote.user_id == user.id)
        .order_by(ContentRequestVote.created_at.desc(), ContentRequest.id.desc())
    ).all()
    return describe(db, list(requests))


def withdraw(db: Session, user: User, request_id: int) -> None:
    vote = db.scalar(
        select(ContentRequestVote).where(ContentRequestVote.request_id == request_id, ContentRequestVote.user_id == user.id)
    )
    if vote is None:
        raise not_found("Request")
    request = db.get(ContentRequest, request_id)
    if request.status not in WAITING:
        raise conflict("request_decided", f"The team already marked this request {request.status}.")
    db.delete(vote)
    db.flush()
    if not _counts(db, [request.id]):
        db.delete(request)
    db.commit()


def _rank(request: ContentRequestOut) -> tuple[int, object]:
    """Most students first; ties go to the oldest request."""
    return (-request.student_count, request.created_at)


def team_list(db: Session, status: str | None) -> TeamRequestsOut:
    """Subject requests ranked by how many students asked; topic requests grouped under their subject."""
    statement = select(ContentRequest)
    if status is not None:
        statement = statement.where(ContentRequest.status == status)
    rows = describe(db, list(db.scalars(statement).all()))
    subjects = sorted((r for r in rows if r.kind == "subject"), key=_rank)
    grouped: dict[int, list[ContentRequestOut]] = defaultdict(list)
    for r in rows:
        if r.kind == "topic":
            grouped[r.subject_id].append(r)
    groups = [
        TeamTopicGroupOut(
            subject_id=subject_id,
            subject_name=items[0].subject_name or "",
            student_count=sum(r.student_count for r in items),
            requests=sorted(items, key=_rank),
        )
        for subject_id, items in grouped.items()
    ]
    groups.sort(key=lambda g: (-g.student_count, min(r.created_at for r in g.requests)))
    return TeamRequestsOut(subjects=subjects, topics=groups)


def _alert(request: ContentRequest, subject_name: str | None) -> tuple[str, str, str]:
    """Title, body and link of the alert sent to every student who asked."""
    name = f"“{request.name}”"
    match request.status:
        case "planned":
            title, body, link = f"{name} is planned", "The team plans to add it.", "/learn"
        case "added" if request.kind == "subject":
            title, body, link = f"{name} was added", "Find it in Subjects and enroll.", "/learn"
        case "added":
            title, body = f"{name} was added", f"It is now a topic in {subject_name}."
            link = f"/learn/subjects/{request.subject_id}"
        case _:
            title, body, link = f"{name} won’t be added", "The team decided not to add it.", "/learn"
    if request.team_note:
        body = f"{body} Team note: {request.team_note}"
    return title, body, link


def update(db: Session, request_id: int, payload: TeamRequestPatch) -> ContentRequest:
    request = db.get(ContentRequest, request_id)
    if request is None:
        raise not_found("Request")
    changed = request.status != payload.status
    request.status = payload.status
    request.team_note = payload.team_note
    request.updated_at = now_local()
    if changed and request.status != "open":
        subject_name = db.scalar(select(Subject.name).where(Subject.id == request.subject_id)) if request.subject_id else None
        title, body, link = _alert(request, subject_name)
        voters = db.scalars(select(ContentRequestVote.user_id).where(ContentRequestVote.request_id == request.id)).all()
        for user_id in voters:
            notify.create(db, user_id, f"request-{request.id}-{request.status}", "request", title, body, link)
    db.commit()
    return request
