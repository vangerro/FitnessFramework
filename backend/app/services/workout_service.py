from datetime import datetime, time
from decimal import Decimal

from sqlalchemy.orm import Session, selectinload

from app.models.exercise import Exercise
from app.models.exercise_set_log import ExerciseSetLog
from app.models.workout import Workout
from app.models.workout_session import WorkoutSession
from app.schemas.workout import TrackedExerciseOut, TrackedSetOut, WorkoutOut


def _loaded_workouts(query):
    return query.options(
        selectinload(Workout.exercises),
        selectinload(Workout.sessions).selectinload(WorkoutSession.set_logs),
    )


def log_workout(
    db: Session,
    *,
    user_id: int,
    name: str,
    date,
    exercises: list[dict],
) -> Workout:
    """Store one performed workout: exercises and the sets that were done."""
    workout = Workout(user_id=user_id, name=name, date=date)
    db.add(workout)
    db.flush()

    session = WorkoutSession(
        workout_id=workout.id,
        user_id=user_id,
        performed_at=datetime.combine(date, time.min),
    )
    db.add(session)
    db.flush()

    for exercise_in in exercises:
        sets = exercise_in["sets"]
        first = sets[0]
        exercise = Exercise(
            workout_id=workout.id,
            name=exercise_in["name"],
            sets=len(sets),
            reps=int(first["reps"]),
            weight=Decimal(first["weight"]),
        )
        db.add(exercise)
        db.flush()
        for index, set_in in enumerate(sets, start=1):
            db.add(
                ExerciseSetLog(
                    session_id=session.id,
                    exercise_id=exercise.id,
                    set_number=index,
                    reps=int(set_in["reps"]),
                    weight=Decimal(set_in["weight"]),
                )
            )

    db.commit()
    stored = get_workout(db, user_id=user_id, workout_id=workout.id)
    if stored is None:
        raise RuntimeError("Logged workout could not be reloaded")
    return stored


def list_workouts(db: Session, *, user_id: int) -> list[Workout]:
    return (
        _loaded_workouts(db.query(Workout))
        .filter(Workout.user_id == user_id)
        .order_by(Workout.date.asc(), Workout.id.asc())
        .all()
    )


def get_workout(db: Session, *, user_id: int, workout_id: int) -> Workout | None:
    return (
        _loaded_workouts(db.query(Workout))
        .filter(Workout.user_id == user_id, Workout.id == workout_id)
        .first()
    )


def delete_workout(db: Session, *, user_id: int, workout_id: int) -> bool:
    workout = (
        db.query(Workout)
        .filter(Workout.user_id == user_id, Workout.id == workout_id)
        .first()
    )
    if not workout:
        return False
    db.delete(workout)
    db.commit()
    return True


def to_workout_out(workout: Workout) -> WorkoutOut:
    logs_by_exercise: dict[int, list[ExerciseSetLog]] = {}
    sessions = sorted(workout.sessions, key=lambda item: (item.performed_at, item.id))
    for session in sessions:
        for log in session.set_logs:
            logs_by_exercise.setdefault(log.exercise_id, []).append(log)

    exercises = []
    for exercise in sorted(workout.exercises, key=lambda item: item.id):
        logs = sorted(
            logs_by_exercise.get(exercise.id, []),
            key=lambda item: (item.session_id, item.set_number, item.id),
        )
        exercises.append(
            TrackedExerciseOut(
                id=exercise.id,
                name=exercise.name,
                sets=[
                    TrackedSetOut(
                        set_number=log.set_number,
                        reps=log.reps,
                        weight=log.weight,
                    )
                    for log in logs
                ],
            )
        )
    return WorkoutOut(
        id=workout.id,
        name=workout.name,
        date=workout.date,
        exercises=exercises,
    )
