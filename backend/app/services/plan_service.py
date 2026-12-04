from datetime import date, datetime, time, timedelta
from decimal import Decimal

from sqlalchemy.orm import Session, selectinload

from app.models.exercise import Exercise
from app.models.exercise_set_log import ExerciseSetLog
from app.models.exercise_set_target import ExerciseSetTarget
from app.models.workout import Workout
from app.models.workout_plan import WorkoutPlan
from app.models.workout_session import WorkoutSession
from app.schemas.workout import (
    DaySessionOut,
    ExerciseWeekStats,
    PerformedExerciseOut,
    PlanDayOut,
    PlanExerciseOut,
    PlanOut,
    PlanSummaryOut,
    SetsOnDate,
    TrackedSetOut,
    WeekDayReview,
    WeekExerciseReview,
    WeekReviewOut,
    WeekSessionReview,
)

RECENT_SESSION_LIMIT = 8


def _plan_query(db: Session):
    return db.query(WorkoutPlan).options(
        selectinload(WorkoutPlan.workouts)
        .selectinload(Workout.exercises)
        .selectinload(Exercise.targets),
        selectinload(WorkoutPlan.workouts)
        .selectinload(Workout.sessions)
        .selectinload(WorkoutSession.set_logs),
    )


def _active_days(plan: WorkoutPlan) -> list[Workout]:
    return sorted(
        [day for day in plan.workouts if not day.archived],
        key=lambda day: (day.day_number or 0, day.id),
    )


def _active_exercises(day: Workout) -> list[Exercise]:
    return sorted(
        [exercise for exercise in day.exercises if not exercise.archived],
        key=lambda exercise: exercise.id,
    )


def _prescribed_sets(exercise: Exercise) -> list[TrackedSetOut]:
    if exercise.targets:
        return [
            TrackedSetOut(
                set_number=target.set_number,
                reps=target.planned_reps,
                weight=target.planned_weight,
            )
            for target in sorted(exercise.targets, key=lambda item: item.set_number)
        ]
    return [
        TrackedSetOut(set_number=index, reps=exercise.reps, weight=exercise.weight)
        for index in range(1, exercise.sets + 1)
    ]


def _session_out(session: WorkoutSession, names_by_id: dict[int, str]) -> DaySessionOut:
    grouped: dict[int, list[ExerciseSetLog]] = {}
    for log in session.set_logs:
        grouped.setdefault(log.exercise_id, []).append(log)
    exercises: list[PerformedExerciseOut] = []
    for exercise_id, logs in grouped.items():
        ordered = sorted(logs, key=lambda item: (item.set_number, item.id))
        exercises.append(
            PerformedExerciseOut(
                exercise_id=exercise_id,
                name=names_by_id.get(exercise_id, "Exercise"),
                sets=[
                    TrackedSetOut(set_number=log.set_number, reps=log.reps, weight=log.weight)
                    for log in ordered
                ],
            )
        )
    return DaySessionOut(id=session.id, date=session.performed_at.date(), exercises=exercises)


def _validate_logged_exercises(day: Workout, exercises: list[dict]) -> dict[int, str]:
    allowed = {exercise.id: exercise.name for exercise in _active_exercises(day)}
    seen: set[int] = set()
    for exercise_in in exercises:
        exercise_id = exercise_in["exercise_id"]
        if exercise_id not in allowed:
            raise ValueError("Exercise is not on this day")
        if exercise_id in seen:
            raise ValueError("Exercise was sent more than once")
        seen.add(exercise_id)
    return allowed


def _replace_set_logs(session: WorkoutSession, exercises: list[dict]) -> None:
    session.set_logs.clear()
    for exercise_in in exercises:
        for index, set_in in enumerate(exercise_in["sets"], start=1):
            session.set_logs.append(
                ExerciseSetLog(
                    exercise_id=exercise_in["exercise_id"],
                    set_number=index,
                    reps=int(set_in["reps"]),
                    weight=Decimal(set_in["weight"]),
                )
            )


def _get_owned_day(
    db: Session, *, user_id: int, plan_id: int, day_id: int
) -> tuple[WorkoutPlan, Workout] | None:
    plan = get_plan(db, user_id=user_id, plan_id=plan_id)
    if plan is None:
        return None
    day = next((item for item in _active_days(plan) if item.id == day_id), None)
    if day is None:
        return None
    return plan, day


def to_plan_out(plan: WorkoutPlan) -> PlanOut:
    days: list[PlanDayOut] = []
    for day in _active_days(plan):
        names = {exercise.id: exercise.name for exercise in day.exercises}
        sessions = sorted(day.sessions, key=lambda item: (item.performed_at, item.id), reverse=True)
        days.append(
            PlanDayOut(
                id=day.id,
                name=day.name,
                day_number=day.day_number or 0,
                exercises=[
                    PlanExerciseOut(
                        id=exercise.id,
                        name=exercise.name,
                        sets=_prescribed_sets(exercise),
                    )
                    for exercise in _active_exercises(day)
                ],
                sessions=[_session_out(session, names) for session in sessions[:RECENT_SESSION_LIMIT]],
            )
        )
    return PlanOut(id=plan.id, name=plan.name, days=days)


def to_summary(plan: WorkoutPlan) -> PlanSummaryOut:
    return PlanSummaryOut(
        id=plan.id,
        name=plan.name,
        day_count=len(_active_days(plan)),
    )


def get_plan(db: Session, *, user_id: int, plan_id: int) -> WorkoutPlan | None:
    return (
        _plan_query(db)
        .filter(WorkoutPlan.user_id == user_id, WorkoutPlan.id == plan_id)
        .first()
    )


def list_plans(db: Session, *, user_id: int) -> list[WorkoutPlan]:
    return (
        _plan_query(db)
        .filter(WorkoutPlan.user_id == user_id)
        .order_by(WorkoutPlan.updated_at.desc(), WorkoutPlan.id.desc())
        .all()
    )


def _write_targets(db: Session, exercise: Exercise, sets: list[dict]) -> None:
    for target in list(exercise.targets):
        db.delete(target)
    db.flush()
    for index, set_in in enumerate(sets, start=1):
        db.add(
            ExerciseSetTarget(
                exercise_id=exercise.id,
                set_number=index,
                planned_reps=int(set_in["reps"]),
                planned_weight=Decimal(set_in["weight"]),
            )
        )
    exercise.sets = len(sets)
    exercise.reps = int(sets[0]["reps"])
    exercise.weight = Decimal(sets[0]["weight"])


def _add_exercise(db: Session, workout_id: int, exercise_in: dict) -> Exercise:
    sets = exercise_in["sets"]
    exercise = Exercise(
        workout_id=workout_id,
        name=exercise_in["name"],
        archived=False,
        sets=len(sets),
        reps=int(sets[0]["reps"]),
        weight=Decimal(sets[0]["weight"]),
    )
    db.add(exercise)
    db.flush()
    _write_targets(db, exercise, sets)
    return exercise


def _add_day(db: Session, *, user_id: int, plan_id: int, day_number: int, day_in: dict) -> Workout:
    day = Workout(
        user_id=user_id,
        plan_id=plan_id,
        day_number=day_number,
        name=day_in["name"],
        date=date.today(),
        archived=False,
    )
    db.add(day)
    db.flush()
    for exercise_in in day_in["exercises"]:
        _add_exercise(db, day.id, exercise_in)
    return day


def _sync_exercises(db: Session, day: Workout, payloads: list[dict]) -> None:
    active = _active_exercises(day)
    for index, payload in enumerate(payloads):
        if index < len(active):
            exercise = active[index]
            exercise.name = payload["name"]
            exercise.archived = False
            _write_targets(db, exercise, payload["sets"])
        else:
            _add_exercise(db, day.id, payload)
    for exercise in active[len(payloads) :]:
        if exercise.set_logs:
            exercise.archived = True
        else:
            db.delete(exercise)


def _sync_days(db: Session, plan: WorkoutPlan, payloads: list[dict]) -> None:
    active = _active_days(plan)
    for index, payload in enumerate(payloads):
        day_number = index + 1
        if index < len(active):
            day = active[index]
            day.name = payload["name"]
            day.day_number = day_number
            day.archived = False
            _sync_exercises(db, day, payload["exercises"])
        else:
            _add_day(
                db,
                user_id=plan.user_id,
                plan_id=plan.id,
                day_number=day_number,
                day_in=payload,
            )
    for day in active[len(payloads) :]:
        if day.sessions:
            day.archived = True
        else:
            db.delete(day)


def create_plan(db: Session, *, user_id: int, name: str, days: list[dict]) -> PlanOut:
    plan = WorkoutPlan(user_id=user_id, name=name)
    db.add(plan)
    db.flush()
    for index, day_in in enumerate(days, start=1):
        _add_day(db, user_id=user_id, plan_id=plan.id, day_number=index, day_in=day_in)
    db.commit()
    stored = get_plan(db, user_id=user_id, plan_id=plan.id)
    if stored is None:
        raise RuntimeError("Plan could not be reloaded")
    return to_plan_out(stored)


def update_plan(
    db: Session, *, user_id: int, plan_id: int, name: str, days: list[dict]
) -> PlanOut | None:
    plan = get_plan(db, user_id=user_id, plan_id=plan_id)
    if plan is None:
        return None
    plan.name = name
    plan.updated_at = datetime.utcnow()
    _sync_days(db, plan, days)
    db.commit()
    stored = get_plan(db, user_id=user_id, plan_id=plan_id)
    if stored is None:
        raise RuntimeError("Plan could not be reloaded")
    return to_plan_out(stored)


def delete_plan(db: Session, *, user_id: int, plan_id: int) -> bool:
    plan = (
        db.query(WorkoutPlan)
        .filter(WorkoutPlan.user_id == user_id, WorkoutPlan.id == plan_id)
        .first()
    )
    if plan is None:
        return False
    db.delete(plan)
    db.commit()
    return True


def log_day_session(
    db: Session,
    *,
    user_id: int,
    plan_id: int,
    day_id: int,
    performed_on: date,
    exercises: list[dict],
) -> DaySessionOut | None:
    owned = _get_owned_day(db, user_id=user_id, plan_id=plan_id, day_id=day_id)
    if owned is None:
        return None
    _, day = owned
    allowed = _validate_logged_exercises(day, exercises)

    session = WorkoutSession(
        workout_id=day.id,
        user_id=user_id,
        performed_at=datetime.combine(performed_on, time.min),
    )
    db.add(session)
    db.flush()
    _replace_set_logs(session, exercises)
    db.flush()
    result = _session_out(session, allowed)
    db.commit()
    return result


def update_day_session(
    db: Session,
    *,
    user_id: int,
    plan_id: int,
    day_id: int,
    session_id: int,
    performed_on: date,
    exercises: list[dict],
) -> DaySessionOut | None:
    owned = _get_owned_day(db, user_id=user_id, plan_id=plan_id, day_id=day_id)
    if owned is None:
        return None
    _, day = owned
    session = _find_day_session(day, user_id=user_id, session_id=session_id)
    if session is None:
        return None

    allowed = _validate_logged_exercises(day, exercises)
    session.performed_at = datetime.combine(performed_on, time.min)
    _replace_set_logs(session, exercises)
    db.flush()
    result = _session_out(session, allowed)
    db.commit()
    return result


def _find_day_session(day: Workout, *, user_id: int, session_id: int) -> WorkoutSession | None:
    return next(
        (
            item
            for item in day.sessions
            if item.id == session_id and item.user_id == user_id
        ),
        None,
    )


def _session_exercise(
    day: Workout, session: WorkoutSession, exercise_id: int
) -> tuple[Exercise, list[ExerciseSetLog]] | None:
    exercise = next((item for item in day.exercises if item.id == exercise_id), None)
    if exercise is None:
        return None
    logs = [log for log in session.set_logs if log.exercise_id == exercise_id]
    if not logs:
        return None
    return exercise, logs


def update_session_exercise(
    db: Session,
    *,
    user_id: int,
    plan_id: int,
    day_id: int,
    session_id: int,
    exercise_id: int,
    sets: list[dict],
) -> DaySessionOut | None:
    owned = _get_owned_day(db, user_id=user_id, plan_id=plan_id, day_id=day_id)
    if owned is None:
        return None
    _, day = owned
    session = _find_day_session(day, user_id=user_id, session_id=session_id)
    if session is None or _session_exercise(day, session, exercise_id) is None:
        return None

    for log in list(session.set_logs):
        if log.exercise_id == exercise_id:
            session.set_logs.remove(log)
    for index, set_in in enumerate(sets, start=1):
        session.set_logs.append(
            ExerciseSetLog(
                exercise_id=exercise_id,
                set_number=index,
                reps=int(set_in["reps"]),
                weight=Decimal(set_in["weight"]),
            )
        )
    db.flush()
    names = {exercise.id: exercise.name for exercise in day.exercises}
    result = _session_out(session, names)
    db.commit()
    return result


def delete_session_exercise(
    db: Session,
    *,
    user_id: int,
    plan_id: int,
    day_id: int,
    session_id: int,
    exercise_id: int,
) -> bool:
    owned = _get_owned_day(db, user_id=user_id, plan_id=plan_id, day_id=day_id)
    if owned is None:
        return False
    _, day = owned
    session = _find_day_session(day, user_id=user_id, session_id=session_id)
    if session is None or _session_exercise(day, session, exercise_id) is None:
        return False

    for log in list(session.set_logs):
        if log.exercise_id == exercise_id:
            session.set_logs.remove(log)
    db.flush()
    if not session.set_logs:
        db.delete(session)
    db.commit()
    return True


def delete_day_session(
    db: Session,
    *,
    user_id: int,
    plan_id: int,
    day_id: int,
    session_id: int,
) -> bool:
    owned = _get_owned_day(db, user_id=user_id, plan_id=plan_id, day_id=day_id)
    if owned is None:
        return False
    _, day = owned
    session = _find_day_session(day, user_id=user_id, session_id=session_id)
    if session is None:
        return False
    db.delete(session)
    db.commit()
    return True


def _week_start(anchor: date) -> date:
    return anchor - timedelta(days=anchor.weekday())


class _VolumeBucket:
    def __init__(self) -> None:
        self.session_ids: set[int] = set()
        self.top_weight: Decimal | None = None
        self.volume = Decimal("0")

    def add(self, session_id: int, reps: int, weight: Decimal) -> None:
        self.session_ids.add(session_id)
        self.volume += Decimal(weight) * reps
        self.top_weight = weight if self.top_weight is None else max(self.top_weight, weight)

    def stats(self) -> ExerciseWeekStats:
        return ExerciseWeekStats(
            sessions=len(self.session_ids),
            top_weight=self.top_weight,
            volume=self.volume,
        )


def week_review(db: Session, *, user_id: int, anchor: date | None = None) -> WeekReviewOut:
    this_start = _week_start(anchor or date.today())
    previous_start = this_start - timedelta(days=7)
    this_end = this_start + timedelta(days=7)
    sessions = (
        db.query(WorkoutSession)
        .options(
            selectinload(WorkoutSession.set_logs),
            selectinload(WorkoutSession.workout).selectinload(Workout.exercises),
            selectinload(WorkoutSession.workout).selectinload(Workout.plan),
        )
        .filter(
            WorkoutSession.user_id == user_id,
            WorkoutSession.performed_at >= datetime.combine(previous_start, time.min),
            WorkoutSession.performed_at < datetime.combine(this_end, time.min),
        )
        .order_by(WorkoutSession.performed_at.asc(), WorkoutSession.id.asc())
        .all()
    )

    this_buckets: dict[str, _VolumeBucket] = {}
    last_buckets: dict[str, _VolumeBucket] = {}
    last_sets: dict[str, dict[date, list[TrackedSetOut]]] = {}
    empty = _VolumeBucket()

    for session in sessions:
        performed_on = session.performed_at.date()
        current = performed_on >= this_start
        names = {exercise.id: exercise.name for exercise in session.workout.exercises}
        buckets = this_buckets if current else last_buckets
        for log in sorted(session.set_logs, key=lambda item: (item.set_number, item.id)):
            name = names.get(log.exercise_id)
            if not name:
                continue
            weight = Decimal(log.weight)
            buckets.setdefault(name, _VolumeBucket()).add(session.id, log.reps, weight)
            if current:
                continue
            last_sets.setdefault(name, {}).setdefault(performed_on, []).append(
                TrackedSetOut(set_number=log.set_number, reps=log.reps, weight=weight)
            )

    days: dict[int, WeekDayReview] = {}
    for session in sessions:
        performed_on = session.performed_at.date()
        if performed_on < this_start:
            continue
        workout = session.workout
        names = {exercise.id: exercise.name for exercise in workout.exercises}
        order = {exercise.id: index for index, exercise in enumerate(workout.exercises)}
        grouped: dict[int, list[ExerciseSetLog]] = {}
        for log in session.set_logs:
            if log.exercise_id in names:
                grouped.setdefault(log.exercise_id, []).append(log)
        exercises = [
            _week_exercise(exercise_id, logs, names[exercise_id], this_buckets, last_buckets, last_sets, empty)
            for exercise_id, logs in sorted(grouped.items(), key=lambda item: (order.get(item[0], 10**9), item[0]))
        ]
        day = days.get(workout.id)
        if day is None:
            day = WeekDayReview(
                plan_id=workout.plan_id,
                plan_name=workout.plan.name if workout.plan else None,
                day_id=workout.id,
                day_name=workout.name,
                sessions=[],
            )
            days[workout.id] = day
        day.sessions.append(
            WeekSessionReview(session_id=session.id, date=performed_on, exercises=exercises)
        )

    return WeekReviewOut(
        week_start=this_start,
        week_end=this_start + timedelta(days=6),
        days=list(days.values()),
    )


def _week_exercise(
    exercise_id: int,
    logs: list[ExerciseSetLog],
    name: str,
    this_buckets: dict[str, _VolumeBucket],
    last_buckets: dict[str, _VolumeBucket],
    last_sets: dict[str, dict[date, list[TrackedSetOut]]],
    empty: _VolumeBucket,
) -> WeekExerciseReview:
    ordered = sorted(logs, key=lambda item: (item.set_number, item.id))
    previous = [
        SetsOnDate(date=performed_on, sets=sets)
        for performed_on, sets in sorted(last_sets.get(name, {}).items())
    ]
    return WeekExerciseReview(
        exercise_id=exercise_id,
        name=name,
        sets=[
            TrackedSetOut(set_number=log.set_number, reps=log.reps, weight=log.weight)
            for log in ordered
        ],
        this_week=this_buckets[name].stats(),
        last_week=last_buckets.get(name, empty).stats(),
        last_week_sets=previous,
    )
