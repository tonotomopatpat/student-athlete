import pytest

from app.core.config import KNOWN_SECRET_KEYS, Settings, require_secret_key


@pytest.mark.parametrize("key", ["", "too-short", *sorted(KNOWN_SECRET_KEYS)])
def test_missing_placeholder_or_short_secret_keys_are_refused(key):
    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        require_secret_key(Settings(secret_key=key))


def test_a_long_random_key_is_accepted():
    require_secret_key(Settings(secret_key="x" * 48))
