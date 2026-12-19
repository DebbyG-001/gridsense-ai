"""Accounts: password hashing, signed session tokens, and the `current_user` dependency.

* Passwords: scrypt with a random salt (standard library, nothing to install).
* Tokens: HMAC-SHA256 signed {user id, expiry}, sent as `Authorization: Bearer <token>`.
  The signing secret is generated once and kept in the database, so tokens survive restarts.
* Login attempts are rate limited in memory (5 failures / 5 minutes per email).

Demo-grade security: fine for a hackathon, but add HTTPS, email verification and
a managed identity service (e.g. Amazon Cognito) before real use.
"""
import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Optional

from fastapi import Header, HTTPException

from app.config import settings
from app.database import repository as repo

TOKEN_TTL_SECONDS = 7 * 24 * 3600
MAX_FAILS, WINDOW = 5, 300
_fails: dict[str, list[float]] = {}
_secret_cache: Optional[bytes] = None
_DUMMY = None


def _secret() -> bytes:
    global _secret_cache
    if _secret_cache is None:
        s = repo.get_setting("auth_secret")
        if not s:
            s = secrets.token_hex(32)
            repo.set_setting("auth_secret", s)
        _secret_cache = s.encode()
    return _secret_cache


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    h = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1, dklen=32)
    return f"scrypt${salt.hex()}${h.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, salt_hex, hash_hex = stored.split("$")
        h = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt_hex), n=2**14, r=8, p=1, dklen=32)
        return hmac.compare_digest(h.hex(), hash_hex)
    except Exception:
        return False


def burn_time(password: str) -> None:
    """Hash anyway for unknown emails so response time does not reveal which emails exist."""
    global _DUMMY
    if _DUMMY is None:
        _DUMMY = hash_password("not-a-real-password")
    verify_password(password, _DUMMY)


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def _unb64(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def create_token(user_id: int) -> str:
    body = _b64(json.dumps({"uid": user_id, "exp": int(time.time()) + TOKEN_TTL_SECONDS}).encode())
    sig = _b64(hmac.new(_secret(), body.encode(), hashlib.sha256).digest())
    return f"{body}.{sig}"


def decode_token(token: str) -> Optional[int]:
    try:
        body, sig = token.split(".")
        good = _b64(hmac.new(_secret(), body.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, good):
            return None
        data = json.loads(_unb64(body))
        return int(data["uid"]) if data["exp"] > time.time() else None
    except Exception:
        return None


def public_user(u: dict) -> dict:
    return {k: u[k] for k in ("id", "name", "email", "role", "created_at", "last_login")}


def current_user(authorization: Optional[str] = Header(default=None)) -> dict:
    """FastAPI dependency: 401 unless a valid Bearer token for an existing user is sent."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Please sign in to continue", headers={"WWW-Authenticate": "Bearer"})
    uid = decode_token(authorization[7:].strip())
    user = repo.get_user(uid) if uid else None
    if not user:
        raise HTTPException(401, "Your session has expired. Please sign in again.",
                            headers={"WWW-Authenticate": "Bearer"})
    return user


# ---- login throttling
def check_throttle(key: str) -> None:
    now = time.time()
    recent = [t for t in _fails.get(key, []) if now - t < WINDOW]
    _fails[key] = recent
    if len(recent) >= MAX_FAILS:
        raise HTTPException(429, "Too many failed attempts. Try again in a few minutes.")


def record_failure(key: str) -> None:
    _fails.setdefault(key, []).append(time.time())


def clear_failures(key: str) -> None:
    _fails.pop(key, None)


def require_ingest_key(x_api_key: Optional[str] = Header(default=None)) -> None:
    """Optional device authentication. Enforced only when INGEST_API_KEY is set."""
    if settings.ingest_api_key and not hmac.compare_digest(x_api_key or "", settings.ingest_api_key):
        raise HTTPException(401, "Invalid or missing X-API-Key for sensor ingestion")
