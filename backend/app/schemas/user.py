from datetime import date

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.dates import age_in_years


def _normalize_email(value: str) -> str:
    return value.strip().lower()


class UserCreate(BaseModel):
    email: EmailStr
    password: str
    trainer_username: str | None = None
    display_name: str | None = None

    @field_validator("email")
    @classmethod
    def lowercase_email(cls, value: str) -> str:
        return _normalize_email(value)


class UserOut(BaseModel):
    id: int
    email: EmailStr
    height_cm: float | None = None
    birthday: date | None = None
    age: int | None = None
    trainer_username: str | None = None
    display_name: str | None = None

    model_config = ConfigDict(from_attributes=True)


class UserProfileUpdate(BaseModel):
    height_cm: float | None = Field(default=None, ge=50, le=280)
    birthday: date | None = None

    @field_validator("birthday")
    @classmethod
    def birthday_is_plausible(cls, value: date | None) -> date | None:
        if value is None:
            return None
        if value > date.today():
            raise ValueError("Birthday must be today or in the past")
        if age_in_years(value) > 120:
            raise ValueError("Birthday is too far in the past")
        return value


class UserLogin(BaseModel):
    email: EmailStr
    password: str
    remember: bool = True

    @field_validator("email")
    @classmethod
    def lowercase_email(cls, value: str) -> str:
        return _normalize_email(value)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
