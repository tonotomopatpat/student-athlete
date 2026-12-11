"""Endpoints for the team (the developers). Every route here must use TeamUser."""

from fastapi import APIRouter

from app.api.deps import DbSession, TeamUser
from app.schemas import ContentRequestOut, RequestStatus, TeamReportOut, TeamRequestPatch, TeamRequestsOut
from app.services import requests, team

router = APIRouter(prefix="/team", tags=["team"])


@router.get("/reports", response_model=list[TeamReportOut])
def list_reports(_user: TeamUser, db: DbSession) -> list[TeamReportOut]:
    return team.reported_questions(db)


@router.get("/requests", response_model=TeamRequestsOut)
def list_requests(_user: TeamUser, db: DbSession, status: RequestStatus | None = None) -> TeamRequestsOut:
    return requests.team_list(db, status)


@router.patch("/requests/{request_id}", response_model=ContentRequestOut)
def update_request(request_id: int, payload: TeamRequestPatch, _user: TeamUser, db: DbSession) -> ContentRequestOut:
    return requests.describe(db, [requests.update(db, request_id, payload)])[0]
