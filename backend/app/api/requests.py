"""Students asking for premade subjects and topics. The team's side is in api/team.py."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.api.deps import CurrentUser, DbSession
from app.schemas import ContentRequestIn, ContentRequestOut, RequestKind, RequestSuggestionOut
from app.services import requests

router = APIRouter(prefix="/requests", tags=["requests"])


@router.get("/search", response_model=list[RequestSuggestionOut])
def search(
    kind: RequestKind,
    user: CurrentUser,
    db: DbSession,
    q: Annotated[str, Query(max_length=120)] = "",
    subject_id: int | None = None,
) -> list[RequestSuggestionOut]:
    return requests.suggestions(db, user, kind, subject_id, q)


@router.post("", response_model=ContentRequestOut, status_code=201)
def create(payload: ContentRequestIn, user: CurrentUser, db: DbSession) -> ContentRequestOut:
    return requests.describe(db, [requests.create(db, user, payload)])[0]


@router.get("/mine", response_model=list[ContentRequestOut])
def mine(user: CurrentUser, db: DbSession) -> list[ContentRequestOut]:
    return requests.mine(db, user)


@router.delete("/{request_id}/vote", status_code=204)
def withdraw(request_id: int, user: CurrentUser, db: DbSession) -> None:
    requests.withdraw(db, user, request_id)
