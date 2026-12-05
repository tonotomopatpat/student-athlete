"""Subject categories.

A category is plain text on the subject, so new programs need no code change: type a new name and it
appears in the lists and filters. SUGGESTED only seeds the suggestions shown while typing.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Subject, User
from app.services import content

SUGGESTED = (
    "Accountancy",
    "Business Administration",
    "Computer Science",
    "Criminology",
    "Education",
    "General Education",
    "Hospitality Management",
    "Information Technology",
    "Nursing",
    "Psychology",
)


def known_categories(db: Session, user: User) -> list[str]:
    in_use = db.scalars(select(Subject.category).where(content.visible_subject_filter(user), Subject.category != "")).all()
    names = {name.casefold(): name for name in SUGGESTED}
    names.update({name.casefold(): name for name in in_use})
    return sorted(names.values(), key=str.casefold)


def normalize_category(db: Session, user: User, value: str) -> str:
    """Collapse spacing and reuse an existing spelling, so "nursing" does not become a second category."""
    cleaned = " ".join(value.split())
    existing = {name.casefold(): name for name in known_categories(db, user)}
    return existing.get(cleaned.casefold(), cleaned)
