from datetime import date

from pydantic import AfterValidator
from typing import Annotated


def age_in_years(birthday: date, today: date | None = None) -> int:
    today = today or date.today()
    years = today.year - birthday.year
    if (today.month, today.day) < (birthday.month, birthday.day):
        years -= 1
    return years


def reject_future_date(value: date) -> date:
    if value > date.today():
        raise ValueError("Date must be today or in the past")
    return value


PastOrToday = Annotated[date, AfterValidator(reject_future_date)]
