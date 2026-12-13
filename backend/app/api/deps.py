from typing import Annotated

from fastapi import Cookie, Depends
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.errors import ApiError
from app.core.security import decode_access_token
from app.models import User

COOKIE_NAME = "access_token"

DbSession = Annotated[Session, Depends(get_db)]


def get_current_user(db: DbSession, access_token: Annotated[str | None, Cookie()] = None) -> User:
    claims = decode_access_token(access_token) if access_token else None
    user = db.get(User, claims[0]) if claims else None
    # A password reset or change raises token_version, which signs out cookies made before it.
    if user is None or claims[1] != user.token_version:
        raise ApiError(401, "unauthenticated", "Please sign in to continue.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_team_user(user: CurrentUser) -> User:
    if not user.is_team:
        raise ApiError(403, "team_only", "Only the team can do this.")
    return user


TeamUser = Annotated[User, Depends(get_team_user)]
