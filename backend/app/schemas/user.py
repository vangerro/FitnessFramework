from pydantic import BaseModel, ConfigDict, EmailStr, Field

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    trainer_username: str | None = None
    display_name: str | None = None


class UserOut(BaseModel):
    id: int
    email: EmailStr
    height_cm: float | None = None
    age: int | None = None
    trainer_username: str | None = None
    display_name: str | None = None

    model_config = ConfigDict(from_attributes=True)


class UserProfileUpdate(BaseModel):
    height_cm: float | None = Field(default=None, ge=50, le=280)
    age: int | None = Field(default=None, ge=1, le=120)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
