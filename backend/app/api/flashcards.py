from datetime import date

from fastapi import APIRouter
from sqlalchemy import func, select

from app.api.deps import CurrentUser, DbSession
from app.core.clock import now_local
from app.core.errors import not_found
from app.ml import leitner
from app.models import Flashcard, FlashcardReview, FlashcardSet, Subject, User
from app.schemas import (
    FlashcardOut,
    FlashcardReviewIn,
    FlashcardReviewOut,
    FlashcardSetIn,
    FlashcardSetOut,
    FlashcardSetSummaryOut,
)
from app.services import content

router = APIRouter(prefix="/flashcard-sets", tags=["flashcards"])


def _own_set(db: DbSession, user: User, set_id: int) -> FlashcardSet:
    card_set = db.get(FlashcardSet, set_id)
    if card_set is None or card_set.owner_id != user.id:
        raise not_found("Flashcard set")
    return card_set


def _waiting(db: DbSession, user: User, card_set: FlashcardSet) -> dict[int, date]:
    """Cards in the set this student reviewed that are not due yet, with the day each comes back.

    Every other card is due, including ones never reviewed.
    """
    rows = db.execute(
        select(FlashcardReview.card_id, FlashcardReview.due_on)
        .join(Flashcard, Flashcard.id == FlashcardReview.card_id)
        .where(
            Flashcard.set_id == card_set.id,
            FlashcardReview.user_id == user.id,
            FlashcardReview.due_on > now_local().date(),
        )
    ).all()
    return dict(rows)


def _summary(db: DbSession, user: User, card_set: FlashcardSet) -> FlashcardSetSummaryOut:
    subject = db.get(Subject, card_set.subject_id) if card_set.subject_id else None
    count = db.scalar(select(func.count(Flashcard.id)).where(Flashcard.set_id == card_set.id)) or 0
    return FlashcardSetSummaryOut(
        id=card_set.id,
        title=card_set.title,
        description=card_set.description,
        subject_id=card_set.subject_id,
        subject_name=subject.name if subject else None,
        card_count=count,
        due_count=count - len(_waiting(db, user, card_set)),
        updated_at=card_set.updated_at,
    )


def _detail(db: DbSession, user: User, card_set: FlashcardSet) -> FlashcardSetOut:
    cards = [FlashcardOut.model_validate(card) for card in card_set.cards]
    waiting = _waiting(db, user, card_set)
    return FlashcardSetOut(
        **_summary(db, user, card_set).model_dump(),
        cards=cards,
        due_card_ids=[card.id for card in card_set.cards if card.id not in waiting],
        next_due_on=min(waiting.values(), default=None),
    )


def _apply(db: DbSession, user: User, card_set: FlashcardSet, payload: FlashcardSetIn) -> None:
    if payload.subject_id is not None:
        content.get_visible_subject(db, user, payload.subject_id)
    card_set.title = payload.title
    card_set.description = payload.description
    card_set.subject_id = payload.subject_id
    card_set.updated_at = now_local()
    # Cards sent with their id are updated in place, so they keep their review schedule; removed cards
    # are deleted along with their reviews.
    existing = {card.id: card for card in card_set.cards}
    cards: list[Flashcard] = []
    for position, item in enumerate(payload.cards, start=1):
        card = existing.pop(item.id, None) if item.id is not None else None
        if card is None:
            card = Flashcard()
        card.position, card.term, card.definition = position, item.term, item.definition
        cards.append(card)
    card_set.cards = cards


@router.get("", response_model=list[FlashcardSetSummaryOut])
def list_sets(user: CurrentUser, db: DbSession) -> list[FlashcardSetSummaryOut]:
    sets = db.scalars(
        select(FlashcardSet)
        .where(FlashcardSet.owner_id == user.id)
        .order_by(FlashcardSet.updated_at.desc(), FlashcardSet.id.desc())
    ).all()
    return [_summary(db, user, card_set) for card_set in sets]


@router.post("", response_model=FlashcardSetOut, status_code=201)
def create_set(payload: FlashcardSetIn, user: CurrentUser, db: DbSession) -> FlashcardSetOut:
    card_set = FlashcardSet(owner_id=user.id)
    _apply(db, user, card_set, payload)
    db.add(card_set)
    db.commit()
    return _detail(db, user, card_set)


@router.get("/{set_id}", response_model=FlashcardSetOut)
def get_set(set_id: int, user: CurrentUser, db: DbSession) -> FlashcardSetOut:
    return _detail(db, user, _own_set(db, user, set_id))


@router.put("/{set_id}", response_model=FlashcardSetOut)
def update_set(set_id: int, payload: FlashcardSetIn, user: CurrentUser, db: DbSession) -> FlashcardSetOut:
    card_set = _own_set(db, user, set_id)
    _apply(db, user, card_set, payload)
    db.commit()
    db.refresh(card_set)
    return _detail(db, user, card_set)


@router.post("/{set_id}/cards/{card_id}/review", response_model=FlashcardReviewOut)
def review_card(set_id: int, card_id: int, payload: FlashcardReviewIn, user: CurrentUser, db: DbSession) -> FlashcardReviewOut:
    """Record one answer and schedule the card's next review. Does not change mastery."""
    card_set = _own_set(db, user, set_id)
    card = db.get(Flashcard, card_id)
    if card is None or card.set_id != card_set.id:
        raise not_found("Flashcard")
    row = db.scalar(select(FlashcardReview).where(FlashcardReview.user_id == user.id, FlashcardReview.card_id == card.id))
    if row is None:
        row = FlashcardReview(user_id=user.id, card_id=card.id, review_count=0)
        db.add(row)
    now = now_local()
    row.box = leitner.next_box(row.box, payload.knew)
    row.due_on = leitner.due_on(row.box, now.date())
    row.review_count += 1
    row.last_reviewed_at = now
    db.commit()
    return FlashcardReviewOut(card_id=card.id, box=row.box, due_on=row.due_on)


@router.delete("/{set_id}", status_code=204)
def delete_set(set_id: int, user: CurrentUser, db: DbSession) -> None:
    db.delete(_own_set(db, user, set_id))
    db.commit()
