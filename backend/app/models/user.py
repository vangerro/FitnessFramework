from sqlalchemy import Column, Date, DateTime, Float, Index, Integer, String
from sqlalchemy.sql import func

from app.core.dates import age_in_years
from app.db.base import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    height_cm = Column(Float, nullable=True)
    birthday = Column(Date, nullable=True)
    stored_age = Column("age", Integer, nullable=True)
    trainer_username = Column(String, unique=True, index=True, nullable=True)
    display_name = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    @property
    def age(self) -> int | None:
        if self.birthday is not None:
            return age_in_years(self.birthday)
        return self.stored_age


Index("uq_users_email_lower", func.lower(User.email), unique=True)
