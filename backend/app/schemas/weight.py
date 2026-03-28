from datetime import date
from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class WeightCreate(BaseModel):
    weight: Decimal
    date: date


class WeightOut(BaseModel):
    id: int
    weight: Decimal
    date: date

    model_config = ConfigDict(from_attributes=True)

