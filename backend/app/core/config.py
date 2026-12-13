from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]

# The key signs login tokens and pseudonymizes students in research exports, so a known or short key would let
# anyone forge a login or reverse the pseudonyms. These are the values that were ever written in this repo.
KNOWN_SECRET_KEYS = frozenset({"dev-only-secret-change-me-dev-only-secret", "change-me-to-a-long-random-string"})
MIN_SECRET_KEY_LENGTH = 32


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    database_url: str = f"sqlite:///{BACKEND_DIR / 'data' / 'sideline.db'}"
    secret_key: str = ""
    timezone: str = "Asia/Manila"
    cookie_secure: bool = False
    token_minutes: int = 60 * 12
    upload_dir: Path = BACKEND_DIR / "data" / "uploads"
    max_upload_bytes: int = 15 * 1024 * 1024
    scheduler_enabled: bool = True
    auto_migrate: bool = True
    recommender_policy: Literal["q_learning", "rule"] = "q_learning"
    vapid_public_key: str = ""
    vapid_private_key: str = ""
    vapid_subject: str = "mailto:admin@example.com"
    frontend_dist: Path = BACKEND_DIR.parent / "frontend" / "dist"
    # Email for password-reset links. With no SMTP_HOST the link is written to the server log instead.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    mail_from: str = ""
    app_url: str = "http://localhost:5173"


@lru_cache
def get_settings() -> Settings:
    return Settings()


def require_secret_key(settings: Settings) -> None:
    """Stop with instructions when SECRET_KEY is missing, a placeholder from this repo, or too short."""
    key = settings.secret_key
    if key in KNOWN_SECRET_KEYS or len(key) < MIN_SECRET_KEY_LENGTH:
        raise RuntimeError(
            f"SECRET_KEY in backend/.env is missing, a placeholder, or shorter than {MIN_SECRET_KEY_LENGTH} characters. "
            'Make one with: python -c "import secrets; print(secrets.token_urlsafe(48))" and put it after SECRET_KEY= '
            "in backend/.env. Keep the same key for the whole pilot: changing it signs everyone out and changes the "
            "pseudonyms in exported logs."
        )
