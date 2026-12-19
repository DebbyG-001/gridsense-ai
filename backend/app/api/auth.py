from fastapi import APIRouter, Depends, HTTPException

from app.database import repository as repo
from app.schemas.sensor import LoginIn, RegisterIn
from app.services import auth

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", status_code=201)
def register(body: RegisterIn):
    try:
        user = repo.create_user(body.name, body.email, auth.hash_password(body.password))
    except ValueError as e:
        raise HTTPException(409, str(e))
    repo.touch_login(user["id"])
    return {"token": auth.create_token(user["id"]), "user": auth.public_user(user)}


@router.post("/login")
def login(body: LoginIn):
    auth.check_throttle(body.email)
    user = repo.get_user_by_email(body.email)
    if not user:
        auth.burn_time(body.password)
    if not user or not auth.verify_password(body.password, user["password_hash"]):
        auth.record_failure(body.email)
        raise HTTPException(401, "Incorrect email or password")
    auth.clear_failures(body.email)
    repo.touch_login(user["id"])
    return {"token": auth.create_token(user["id"]), "user": auth.public_user(user)}


@router.get("/me")
def me(user: dict = Depends(auth.current_user)):
    return {"user": auth.public_user(user)}
