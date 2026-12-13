"""Password resets, the "download my data" file and account deletion (feature 16)."""

from datetime import timedelta
from typing import Any

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.core.clock import now_local
from app.core.config import get_settings
from app.core.mailer import send_mail
from app.core.security import hash_reset_token, new_reset_token
from app.models import (
    AuthToken,
    Commitment,
    ContentRequestVote,
    Enrollment,
    Flashcard,
    FlashcardReview,
    FlashcardSet,
    GenerationJob,
    Material,
    Notification,
    Question,
    QuestionReport,
    Recommendation,
    Requirement,
    Response,
    StudySession,
    Subject,
    Topic,
    TopicMastery,
    User,
)
from app.services.materials import delete_stored_file

RESET_PURPOSE = "reset"
RESET_MINUTES = 30

# Everything a student owns, by the column that points at them. Push subscriptions are left out of the
# export on purpose: they hold this device's push keys, not the student's data.
_BY_USER = (Enrollment, TopicMastery, Response, Commitment, Requirement, Recommendation, StudySession,
            Notification, FlashcardReview, ContentRequestVote, QuestionReport, GenerationJob)
_PROFILE_FIELDS = ("id", "email", "name", "sport", "study_window_start", "study_window_end", "buffer_minutes",
                   "reminder_minutes", "is_team", "created_at")


def start_password_reset(db: Session, email: str) -> tuple[str, str] | None:
    """Make a reset link for an existing account and return (email, link); None when there is no account.

    Earlier unused links for the same account stop working, so only the newest email counts.
    """
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        return None
    now = now_local()
    db.execute(
        update(AuthToken)
        .where(AuthToken.user_id == user.id, AuthToken.purpose == RESET_PURPOSE, AuthToken.used_at.is_(None))
        .values(used_at=now)
    )
    token, token_hash = new_reset_token()
    db.add(AuthToken(user_id=user.id, purpose=RESET_PURPOSE, token_hash=token_hash,
                     expires_at=now + timedelta(minutes=RESET_MINUTES)))
    db.commit()
    link = f"{get_settings().app_url.rstrip('/')}/reset-password?token={token}"
    return user.email, link


def send_reset_email(email: str, link: str) -> None:
    body = (
        "Someone asked to reset the password for your Sideline account.\n\n"
        f"Set a new password here (the link works once, for {RESET_MINUTES} minutes):\n{link}\n\n"
        "If this wasn't you, ignore this email. Your password stays the same."
    )
    send_mail(email, "Reset your Sideline password", body)


def use_reset_token(db: Session, token: str) -> User | None:
    """The account for a valid, unused, unexpired link, marking the link used; None otherwise."""
    row = db.scalar(select(AuthToken).where(AuthToken.token_hash == hash_reset_token(token),
                                            AuthToken.purpose == RESET_PURPOSE))
    now = now_local()
    if row is None or row.used_at is not None or row.expires_at < now:
        return None
    row.used_at = now
    return db.get(User, row.user_id)


def _row(item: Any) -> dict:
    return {column.name: getattr(item, column.name) for column in item.__table__.columns}


def export_user_data(db: Session, user: User) -> dict:
    data: dict[str, Any] = {"profile": {field: getattr(user, field) for field in _PROFILE_FIELDS}}
    for model in _BY_USER:
        data[model.__tablename__] = [_row(r) for r in db.scalars(select(model).where(model.user_id == user.id))]
    subjects = db.scalars(select(Subject).where(Subject.owner_id == user.id)).all()
    data["subjects"] = [_row(s) for s in subjects]
    subject_ids = [s.id for s in subjects]
    data["topics"] = [_row(t) for t in db.scalars(select(Topic).where(Topic.subject_id.in_(subject_ids)))]
    data["questions"] = [_row(q) for q in db.scalars(select(Question).where(Question.owner_id == user.id))]
    sets = db.scalars(select(FlashcardSet).where(FlashcardSet.owner_id == user.id)).all()
    data["flashcard_sets"] = [_row(s) for s in sets]
    set_ids = [s.id for s in sets]
    data["flashcards"] = [_row(c) for c in db.scalars(select(Flashcard).where(Flashcard.set_id.in_(set_ids)))]
    # Uploaded files are listed, not included; each one can be downloaded from its topic page.
    data["materials"] = [_row(m) for m in db.scalars(select(Material).where(Material.uploader_id == user.id))]
    return data


def delete_account(db: Session, user: User) -> None:
    """Delete the account; the database removes every row that points at it (all foreign keys cascade)."""
    stored = db.scalars(select(Material.stored_name).where(Material.uploader_id == user.id)).all()
    user_id = user.id
    db.expunge(user)
    db.execute(delete(User).where(User.id == user_id))
    db.commit()
    for name in stored:
        delete_stored_file(name)
