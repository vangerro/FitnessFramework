from datetime import date, datetime
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.body_measurement import BodyMeasurementOut
from app.schemas.weight import WeightOut
from app.schemas.workout import WorkoutOut


class ConnectionAction(str, Enum):
    accept = "accept"
    reject = "reject"


TRAINER_USERNAME_PATTERN = r"^[a-z0-9_]{3,30}$"


class TrainerProfileCreate(BaseModel):
    trainer_username: str = Field(min_length=3, max_length=30)
    display_name: str | None = Field(default=None, max_length=80)

    @field_validator("trainer_username")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        normalized = value.strip().lower()
        import re

        if not re.fullmatch(TRAINER_USERNAME_PATTERN, normalized):
            raise ValueError(
                "Username must be 3–30 characters: lowercase letters, numbers, underscores"
            )
        return normalized


class TrainerProfileUpdate(BaseModel):
    display_name: str | None = Field(default=None, max_length=80)


class TrainerProfileOut(BaseModel):
    trainer_username: str
    display_name: str | None = None

    model_config = ConfigDict(from_attributes=True)


class TrainerLookupOut(BaseModel):
    trainer_username: str
    display_name: str | None = None


class ConnectionCreate(BaseModel):
    trainer_username: str = Field(min_length=3, max_length=30)

    @field_validator("trainer_username")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        return value.strip().lower()


class ConnectionOut(BaseModel):
    id: int
    trainer_id: int
    client_id: int
    status: str
    requested_at: datetime
    responded_at: datetime | None = None
    trainer_username: str | None = None
    trainer_display_name: str | None = None
    client_email: str | None = None
    client_display_name: str | None = None

    model_config = ConfigDict(from_attributes=True)


class ConnectionRespond(BaseModel):
    action: ConnectionAction


class ClientSummaryOut(BaseModel):
    client_id: int
    email: str
    display_name: str | None = None
    height_cm: float | None = None
    age: int | None = None
    latest_weight: float | None = None
    latest_weight_date: date | None = None
    recent_session_count: int = 0
    linked_at: datetime | None = None


class ClientDetailOut(BaseModel):
    client_id: int
    email: str
    display_name: str | None = None
    height_cm: float | None = None
    age: int | None = None
    link_status: str
    linked_at: datetime | None = None


class ClientWorkoutsOut(BaseModel):
    workouts: list[WorkoutOut]
