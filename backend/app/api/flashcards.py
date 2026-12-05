from fastapi import APIRouter
from sqlalchemy import func, select

from app.api.deps import CurrentUser, DbSession
from app.core.clock import now_local
from app.core.errors import not_found
from app.models import Flashcard, FlashcardSet, Subject, User
from app.schemas import FlashcardOut, FlashcardSetIn, FlashcardSetOut, FlashcardSetSummaryOut
from app.services import content

router = APIRouter(prefix="/flashcard-sets", tags=["flashcards"])


def _own_set(db: DbSession, user: User, set_id: int) -> FlashcardSet:
    card_set = db.get(FlashcardSet, set_id)
    if card_set is None or card_set.owner_id != user.id:
        raise not_found("Flashcard set")
    return card_set


def _summary(db: DbSession, card_set: FlashcardSet) -> FlashcardSetSummaryOut:
    subject = db.get(Subject, card_set.subject_id) if card_set.subject_id else None
    count = db.scalar(select(func.count(Flashcard.id)).where(Flashcard.set_id == card_set.id)) or 0
    return FlashcardSetSummaryOut(
        id=card_set.id,
        title=card_set.title,
        description=card_set.description,
        subject_id=card_set.subject_id,
        subject_name=subject.name if subject else None,
        card_count=count,
        updated_at=card_set.updated_at,
    )


def _detail(db: DbSession, card_set: FlashcardSet) -> FlashcardSetOut:
    cards = [FlashcardOut.model_validate(card) for card in card_set.cards]
    return FlashcardSetOut(**_summary(db, card_set).model_dump(), cards=cards)


def _apply(db: DbSession, user: User, card_set: FlashcardSet, payload: FlashcardSetIn) -> None:
    if payload.subject_id is not None:
        content.get_visible_subject(db, user, payload.subject_id)
    card_set.title = payload.title
    card_set.description = payload.description
    card_set.subject_id = payload.subject_id
    card_set.updated_at = now_local()
    card_set.cards = [
        Flashcard(position=position, term=card.term, definition=card.definition)
        for position, card in enumerate(payload.cards, start=1)
    ]


@router.get("", response_model=list[FlashcardSetSummaryOut])
def list_sets(user: CurrentUser, db: DbSession) -> list[FlashcardSetSummaryOut]:
    sets = db.scalars(
        select(FlashcardSet)
        .where(FlashcardSet.owner_id == user.id)
        .order_by(FlashcardSet.updated_at.desc(), FlashcardSet.id.desc())
    ).all()
    return [_summary(db, card_set) for card_set in sets]


@router.post("", response_model=FlashcardSetOut, status_code=201)
def create_set(payload: FlashcardSetIn, user: CurrentUser, db: DbSession) -> FlashcardSetOut:
    card_set = FlashcardSet(owner_id=user.id)
    _apply(db, user, card_set, payload)
    db.add(card_set)
    db.commit()
    return _detail(db, card_set)


@router.get("/{set_id}", response_model=FlashcardSetOut)
def get_set(set_id: int, user: CurrentUser, db: DbSession) -> FlashcardSetOut:
    return _detail(db, _own_set(db, user, set_id))


@router.put("/{set_id}", response_model=FlashcardSetOut)
def update_set(set_id: int, payload: FlashcardSetIn, user: CurrentUser, db: DbSession) -> FlashcardSetOut:
    card_set = _own_set(db, user, set_id)
    _apply(db, user, card_set, payload)
    db.commit()
    db.refresh(card_set)
    return _detail(db, card_set)


@router.delete("/{set_id}", status_code=204)
def delete_set(set_id: int, user: CurrentUser, db: DbSession) -> None:
    db.delete(_own_set(db, user, set_id))
    db.commit()
