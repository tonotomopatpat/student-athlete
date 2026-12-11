from fastapi import APIRouter

from app.api.deps import CurrentUser, DbSession
from app.schemas import AnnouncementOut
from app.services import announcements

router = APIRouter(prefix="/announcements", tags=["announcements"])


@router.get("", response_model=list[AnnouncementOut])
def list_announcements(_user: CurrentUser, db: DbSession) -> list[AnnouncementOut]:
    return announcements.latest(db)
