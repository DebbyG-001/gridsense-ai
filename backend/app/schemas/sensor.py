from datetime import datetime
from typing import Literal, Optional

import re

from pydantic import BaseModel, Field, field_validator


class SensorReadingIn(BaseModel):
    """One sensor reading, as sent by the simulator or by AWS IoT Core."""

    device_id: str = Field(min_length=1, max_length=40, examples=["TX-001"])
    voltage: float = Field(ge=0, le=1000, description="Line voltage in volts")
    current: float = Field(ge=0, le=3000, description="Current in amps")
    temperature: float = Field(ge=-40, le=300, description="Temperature in °C")
    power_kw: Optional[float] = Field(
        default=None, ge=0, le=10000,
        description="Active power in kW. Calculated from V x I if omitted.",
    )
    timestamp: Optional[datetime] = None
    location: Optional[str] = Field(default=None, max_length=120)
    operating_status: Literal["running", "degraded", "fault", "offline"] = "running"
    simulated: bool = Field(
        default=True, description="True for simulated data. Real sensors must send false."
    )
    source: str = Field(default="simulator", max_length=40)

    @field_validator("device_id")
    @classmethod
    def clean_id(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("device_id must not be blank")
        return v.upper()


class AlertUpdate(BaseModel):
    status: Literal["acknowledged", "resolved"]
    note: Optional[str] = Field(default=None, max_length=300)


class MaintenanceUpdate(BaseModel):
    status: Literal["scheduled", "in_progress", "completed", "clear"]


class InjectAnomaly(BaseModel):
    device_id: str
    mode: Literal["normal", "warning", "fault"] = "fault"
    anomaly_type: Optional[
        Literal["overheating", "voltage_sag", "voltage_surge", "overload", "combined"]
    ] = None
    duration_seconds: Optional[int] = Field(
        default=None, ge=5, le=3600,
        description="Auto-clear after N seconds. Omit to keep until cleared.",
    )


class SimulatorStart(BaseModel):
    interval_seconds: Optional[float] = Field(default=None, ge=0.5, le=30)


class ThresholdUpdate(BaseModel):
    thresholds: dict[str, float]


_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class LoginIn(BaseModel):
    email: str = Field(max_length=200)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def norm_email(cls, v: str) -> str:
        return v.strip().lower()


class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: str = Field(max_length=200)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Name must not be blank")
        return v

    @field_validator("email")
    @classmethod
    def valid_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not _EMAIL.match(v):
            raise ValueError("Enter a valid email address")
        return v
