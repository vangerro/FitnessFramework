from datetime import date
from decimal import Decimal

from pydantic import BaseModel, ConfigDict

from app.core.dates import PastOrToday


class WeightCreate(BaseModel):
    weight: Decimal
    date: PastOrToday


class WeightOut(BaseModel):
    id: int
    weight: Decimal
    date: date

    model_config = ConfigDict(from_attributes=True)

