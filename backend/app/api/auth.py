import threading
import time
from collections import defaultdict, deque

from fastapi import APIRouter, BackgroundTasks, Request, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.api.deps import COOKIE_NAME, CurrentUser, DbSession
from app.core.config import get_settings
from app.core.errors import ApiError, conflict
from app.core.ratelimit import SlidingWindowLimiter
from app.core.security import create_access_token, hash_password, verify_password
from app.models import User
from app.schemas import (
    ChangePasswordIn,
    DeleteAccountIn,
    ForgotPasswordIn,
    LoginIn,
    RegisterIn,
    ResetPasswordIn,
    SettingsIn,
    UserOut,
)
from app.services import accounts

router = APIRouter(prefix="/auth", tags=["auth"])

_FAILURE_WINDOW_SECONDS = 300
_MAX_FAILURES = 8
_failures: dict[str, deque[float]] = defaultdict(deque)
_lock = threading.Lock()
_DUMMY_HASH = hash_password("dummy-password-for-timing")
_forgot_limiter = SlidingWindowLimiter("forgot", 5, 3600, "Too many reset requests. Try again in an hour.")
_reset_limiter = SlidingWindowLimiter("reset", 20, 3600, "Too many attempts. Try again in an hour.")


def reset_rate_limits() -> None:
    with _lock:
        _failures.clear()


def _limit_key(request: Request, email: str) -> str:
    client = request.client.host if request.client else "unknown"
    return f"{client}:{email}"


def _check_not_limited(key: str) -> None:
    now = time.monotonic()
    with _lock:
        attempts = _failures[key]
        while attempts and now - attempts[0] > _FAILURE_WINDOW_SECONDS:
            attempts.popleft()
        if len(attempts) >= _MAX_FAILURES:
            raise ApiError(429, "too_many_attempts", "Too many failed sign-in attempts. Try again in a few minutes.")


def _record_failure(key: str) -> None:
    with _lock:
        _failures[key].append(time.monotonic())


def _client(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _set_cookie(response: Response, user: User) -> None:
    settings = get_settings()
    response.set_cookie(
        COOKIE_NAME,
        create_access_token(user.id, user.token_version),
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        max_age=settings.token_minutes * 60,
        path="/",
    )


@router.post("/register", response_model=UserOut, status_code=201)
def register(payload: RegisterIn, response: Response, db: DbSession) -> User:
    if db.scalar(select(User.id).where(User.email == payload.email)):
        raise conflict("email_taken", "An account with this email already exists.")
    user = User(
        email=payload.email,
        name=payload.name,
        sport=payload.sport or None,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise conflict("email_taken", "An account with this email already exists.")
    _set_cookie(response, user)
    return user


@router.post("/login", response_model=UserOut)
def login(payload: LoginIn, request: Request, response: Response, db: DbSession) -> User:
    key = _limit_key(request, payload.email)
    _check_not_limited(key)
    user = db.scalar(select(User).where(User.email == payload.email))
    valid = verify_password(payload.password, user.password_hash if user else _DUMMY_HASH)
    if user is None or not valid:
        _record_failure(key)
        raise ApiError(401, "invalid_credentials", "Email or password is incorrect.")
    _set_cookie(response, user)
    return user


@router.post("/logout", status_code=204)
def logout(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/")


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> User:
    return user


@router.patch("/me", response_model=UserOut)
def update_me(payload: SettingsIn, user: CurrentUser, db: DbSession) -> User:
    changes = payload.model_dump(exclude_unset=True, exclude_none=True)
    start = changes.get("study_window_start", user.study_window_start)
    end = changes.get("study_window_end", user.study_window_end)
    if end - start < 60:
        raise ApiError(422, "invalid_window", "Study window must be at least 60 minutes long.")
    for field, value in changes.items():
        setattr(user, field, value)
    db.commit()
    return user


@router.post("/forgot", status_code=202)
def forgot_password(payload: ForgotPasswordIn, request: Request, background: BackgroundTasks, db: DbSession) -> dict:
    _forgot_limiter.hit(f"{_client(request)}:{payload.email}")
    _forgot_limiter.hit(_client(request))
    found = accounts.start_password_reset(db, payload.email)
    if found:
        # Sent after the response, so the answer takes the same time whether or not the account exists.
        background.add_task(accounts.send_reset_email, *found)
    return {"message": "If that email has an account, we sent a link to reset the password."}


@router.post("/reset", response_model=UserOut)
def reset_password(payload: ResetPasswordIn, request: Request, response: Response, db: DbSession) -> User:
    _reset_limiter.hit(_client(request))
    user = accounts.use_reset_token(db, payload.token)
    if user is None:
        raise ApiError(400, "invalid_reset_link", "This link is wrong, used or older than 30 minutes. Ask for a new one.")
    user.password_hash = hash_password(payload.password)
    user.token_version += 1
    db.commit()
    _set_cookie(response, user)
    return user


def _check_password(request: Request, user: User, password: str) -> None:
    key = _limit_key(request, user.email)
    _check_not_limited(key)
    if not verify_password(password, user.password_hash):
        _record_failure(key)
        raise ApiError(400, "wrong_password", "That password is incorrect.")


@router.post("/change-password", status_code=204)
def change_password(payload: ChangePasswordIn, request: Request, response: Response, user: CurrentUser, db: DbSession) -> None:
    _check_password(request, user, payload.current_password)
    user.password_hash = hash_password(payload.new_password)
    user.token_version += 1
    db.commit()
    # Other devices are signed out; this one gets a fresh cookie.
    _set_cookie(response, user)


@router.get("/me/export")
def export_my_data(user: CurrentUser, db: DbSession) -> JSONResponse:
    data = jsonable_encoder(accounts.export_user_data(db, user))
    return JSONResponse(data, headers={"Content-Disposition": 'attachment; filename="sideline-my-data.json"'})


@router.post("/delete-account", status_code=204)
def delete_my_account(payload: DeleteAccountIn, request: Request, response: Response, user: CurrentUser, db: DbSession) -> None:
    _check_password(request, user, payload.password)
    accounts.delete_account(db, user)
    response.delete_cookie(COOKIE_NAME, path="/")
