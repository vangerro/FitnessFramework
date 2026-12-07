from datetime import date
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.core.dates import PastOrToday

MEASUREMENT_FIELDS = ("chest", "waist", "arms", "shoulder", "legs", "calves")


class BodyMeasurementCreate(BaseModel):
    chest: Decimal | None = Field(default=None, ge=0, le=300)
    waist: Decimal | None = Field(default=None, ge=0, le=300)
    arms: Decimal | None = Field(default=None, ge=0, le=300)
    shoulder: Decimal | None = Field(default=None, ge=0, le=300)
    legs: Decimal | None = Field(default=None, ge=0, le=300)
    calves: Decimal | None = Field(default=None, ge=0, le=300)
    date: PastOrToday

    @model_validator(mode="after")
    def require_one_measurement(self):
        if all(getattr(self, field) is None for field in MEASUREMENT_FIELDS):
            raise ValueError("Enter at least one measurement")
        return self


class BodyMeasurementOut(BaseModel):
    id: int
    chest: Decimal | None = None
    waist: Decimal | None = None
    arms: Decimal | None = None
    shoulder: Decimal | None = None
    legs: Decimal | None = None
    calves: Decimal | None = None
    date: date

    model_config = ConfigDict(from_attributes=True)
