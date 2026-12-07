from datetime import date
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.dates import PastOrToday


class TrackedSetIn(BaseModel):
    reps: int = Field(ge=1, le=100)
    weight: Decimal = Field(ge=0, le=1000)


class TrackedExerciseIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    sets: list[TrackedSetIn] = Field(min_length=1, max_length=20)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Exercise name is required")
        return cleaned


class WorkoutCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    date: PastOrToday
    exercises: list[TrackedExerciseIn] = Field(min_length=1, max_length=30)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Workout name is required")
        return cleaned


class TrackedSetOut(BaseModel):
    set_number: int
    reps: int
    weight: Decimal

    model_config = ConfigDict(from_attributes=True)


class TrackedExerciseOut(BaseModel):
    id: int
    name: str
    sets: list[TrackedSetOut]


class WorkoutOut(BaseModel):
    id: int
    name: str
    date: date
    exercises: list[TrackedExerciseOut] = Field(default_factory=list)


class PlanDayIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    exercises: list[TrackedExerciseIn] = Field(min_length=1, max_length=20)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Day name is required")
        return cleaned


class PlanWrite(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    days: list[PlanDayIn] = Field(min_length=1, max_length=7)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Plan name is required")
        return cleaned


class PlanExerciseOut(BaseModel):
    id: int
    name: str
    sets: list[TrackedSetOut]


class PerformedExerciseOut(BaseModel):
    exercise_id: int
    name: str
    sets: list[TrackedSetOut]


class DaySessionOut(BaseModel):
    id: int
    date: date
    exercises: list[PerformedExerciseOut]


class PlanDayOut(BaseModel):
    id: int
    name: str
    day_number: int
    exercises: list[PlanExerciseOut]
    sessions: list[DaySessionOut] = Field(default_factory=list)


class PlanSummaryOut(BaseModel):
    id: int
    name: str
    day_count: int


class PlanOut(BaseModel):
    id: int
    name: str
    days: list[PlanDayOut]


class LoggedExerciseIn(BaseModel):
    exercise_id: int
    sets: list[TrackedSetIn] = Field(min_length=1, max_length=20)


class DaySessionCreate(BaseModel):
    date: PastOrToday
    exercises: list[LoggedExerciseIn] = Field(min_length=1, max_length=20)


class ExerciseSetsUpdate(BaseModel):
    sets: list[TrackedSetIn] = Field(min_length=1, max_length=20)


class ExerciseWeekStats(BaseModel):
    sessions: int = 0
    top_weight: Decimal | None = None
    volume: Decimal = Decimal("0")


class SetsOnDate(BaseModel):
    date: date
    sets: list[TrackedSetOut]


class WeekExerciseReview(BaseModel):
    exercise_id: int
    name: str
    sets: list[TrackedSetOut]
    this_week: ExerciseWeekStats
    last_week: ExerciseWeekStats
    last_week_sets: list[SetsOnDate]


class WeekSessionReview(BaseModel):
    session_id: int
    date: date
    exercises: list[WeekExerciseReview]


class WeekDayReview(BaseModel):
    plan_id: int | None = None
    plan_name: str | None = None
    day_id: int
    day_name: str
    sessions: list[WeekSessionReview]


class WeekReviewOut(BaseModel):
    week_start: date
    week_end: date
    days: list[WeekDayReview]
