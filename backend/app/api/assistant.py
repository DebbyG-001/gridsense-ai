from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.services import gemini
from app.services.auth import current_user

router = APIRouter(prefix="/api/assistant", tags=["assistant"])


class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=2000)


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    history: list[Turn] = Field(default_factory=list, max_length=20)


@router.get("/status")
def status():
    return gemini.status()


@router.post("/chat")
def chat(body: ChatIn, user: dict = Depends(current_user)):
    gemini.rate_limit(user["id"])
    reply = gemini.chat(body.message.strip(), [t.model_dump() for t in body.history])
    return {"reply": reply, "model": gemini.settings.gemini_model, "data_source": "SIMULATED"}


@router.post("/explain-alert/{alert_id}")
def explain_alert(alert_id: int, user: dict = Depends(current_user)):
    gemini.rate_limit(user["id"])
    return {"explanation": gemini.explain_alert(alert_id), "model": gemini.settings.gemini_model}


@router.post("/report/{device_id}")
def report(device_id: str, user: dict = Depends(current_user)):
    gemini.rate_limit(user["id"])
    return {"report": gemini.draft_report(device_id.upper()), "model": gemini.settings.gemini_model}
