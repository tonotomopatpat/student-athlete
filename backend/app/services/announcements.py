"""Announcements the team posts to every student (feature 5).

Nothing here fetches other websites: the team writes each announcement, and the Arellano links list lives in
the frontend. With `notify`, every account also gets one alert, keyed `announcement:<id>` so it never repeats.
"""

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.clock import now_local
from app.core.errors import not_found
from app.models import Announcement, Notification, User
from app.schemas import AnnouncementIn, AnnouncementPatch
from app.services import notify

LATEST_LIMIT = 50


def event_key(announcement_id: int) -> str:
    return f"announcement:{announcement_id}"


def latest(db: Session) -> list[Announcement]:
    return list(
        db.scalars(
            select(Announcement).order_by(Announcement.created_at.desc(), Announcement.id.desc()).limit(LATEST_LIMIT)
        ).all()
    )


def _get(db: Session, announcement_id: int) -> Announcement:
    announcement = db.get(Announcement, announcement_id)
    if announcement is None:
        raise not_found("Announcement")
    return announcement


def _alert_everyone(db: Session, announcement: Announcement) -> int:
    body = announcement.body if len(announcement.body) <= 300 else f"{announcement.body[:297]}..."
    created = 0
    for user_id in db.scalars(select(User.id)).all():
        made = notify.create(db, user_id, event_key(announcement.id), "announcement", announcement.title, body, "/news")
        created += made is not None
    return created


def create(db: Session, author: User, payload: AnnouncementIn) -> Announcement:
    now = now_local()
    announcement = Announcement(
        title=payload.title, body=payload.body, link=payload.link, author_id=author.id, created_at=now, updated_at=now
    )
    db.add(announcement)
    db.flush()
    if payload.notify:
        _alert_everyone(db, announcement)
    db.commit()
    return announcement


def update(db: Session, announcement_id: int, payload: AnnouncementPatch) -> Announcement:
    announcement = _get(db, announcement_id)
    if payload.title is not None:
        announcement.title = payload.title
    if payload.body is not None:
        announcement.body = payload.body
    if payload.clear_link:
        announcement.link = None
    elif payload.link is not None:
        announcement.link = payload.link
    announcement.updated_at = now_local()
    db.commit()
    return announcement


def remove(db: Session, announcement_id: int) -> None:
    announcement = _get(db, announcement_id)
    db.execute(delete(Notification).where(Notification.event_key == event_key(announcement.id)))
    db.delete(announcement)
    db.commit()
