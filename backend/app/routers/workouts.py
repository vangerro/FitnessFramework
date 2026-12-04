from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.schemas.workout import (
    DaySessionCreate,
    DaySessionOut,
    ExerciseSetsUpdate,
    PlanOut,
    PlanSummaryOut,
    PlanWrite,
    WeekReviewOut,
    WorkoutCreate,
    WorkoutOut,
)
from app.services import plan_service
from app.services.workout_service import (
    delete_workout,
    get_workout,
    list_workouts,
    log_workout,
    to_workout_out,
)

router = APIRouter()


def _plan_payload(payload: PlanWrite) -> tuple[str, list[dict]]:
    return payload.name, [day.model_dump() for day in payload.days]


@router.get("/plans", response_model=list[PlanSummaryOut])
def get_my_plans(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return [plan_service.to_summary(plan) for plan in plan_service.list_plans(db, user_id=current_user.id)]


@router.post("/plans", response_model=PlanOut)
def create_my_plan(
    payload: PlanWrite,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    name, days = _plan_payload(payload)
    return plan_service.create_plan(db, user_id=current_user.id, name=name, days=days)


@router.get("/review", response_model=WeekReviewOut)
def get_my_week_review(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return plan_service.week_review(db, user_id=current_user.id)


@router.get("/plans/{plan_id}", response_model=PlanOut)
def get_my_plan(
    plan_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = plan_service.get_plan(db, user_id=current_user.id, plan_id=plan_id)
    if plan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workout plan not found")
    return plan_service.to_plan_out(plan)


@router.put("/plans/{plan_id}", response_model=PlanOut)
def update_my_plan(
    plan_id: int,
    payload: PlanWrite,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    name, days = _plan_payload(payload)
    plan = plan_service.update_plan(
        db, user_id=current_user.id, plan_id=plan_id, name=name, days=days
    )
    if plan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workout plan not found")
    return plan


@router.delete("/plans/{plan_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_plan(
    plan_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ok = plan_service.delete_plan(db, user_id=current_user.id, plan_id=plan_id)
    if not ok:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workout plan not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/plans/{plan_id}/days/{day_id}/sessions", response_model=DaySessionOut)
def log_plan_day(
    plan_id: int,
    day_id: int,
    payload: DaySessionCreate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        session = plan_service.log_day_session(
            db,
            user_id=current_user.id,
            plan_id=plan_id,
            day_id=day_id,
            performed_on=payload.date,
            exercises=[exercise.model_dump() for exercise in payload.exercises],
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workout plan or day not found")
    return session


@router.put(
    "/plans/{plan_id}/days/{day_id}/sessions/{session_id}",
    response_model=DaySessionOut,
)
def update_plan_day_session(
    plan_id: int,
    day_id: int,
    session_id: int,
    payload: DaySessionCreate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        session = plan_service.update_day_session(
            db,
            user_id=current_user.id,
            plan_id=plan_id,
            day_id=day_id,
            session_id=session_id,
            performed_on=payload.date,
            exercises=[exercise.model_dump() for exercise in payload.exercises],
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    return session


@router.delete(
    "/plans/{plan_id}/days/{day_id}/sessions/{session_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_plan_day_session(
    plan_id: int,
    day_id: int,
    session_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ok = plan_service.delete_day_session(
        db,
        user_id=current_user.id,
        plan_id=plan_id,
        day_id=day_id,
        session_id=session_id,
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put(
    "/plans/{plan_id}/days/{day_id}/sessions/{session_id}/exercises/{exercise_id}",
    response_model=DaySessionOut,
)
def update_session_exercise(
    plan_id: int,
    day_id: int,
    session_id: int,
    exercise_id: int,
    payload: ExerciseSetsUpdate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = plan_service.update_session_exercise(
        db,
        user_id=current_user.id,
        plan_id=plan_id,
        day_id=day_id,
        session_id=session_id,
        exercise_id=exercise_id,
        sets=[item.model_dump() for item in payload.sets],
    )
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exercise not found in session")
    return session


@router.delete(
    "/plans/{plan_id}/days/{day_id}/sessions/{session_id}/exercises/{exercise_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_session_exercise(
    plan_id: int,
    day_id: int,
    session_id: int,
    exercise_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ok = plan_service.delete_session_exercise(
        db,
        user_id=current_user.id,
        plan_id=plan_id,
        day_id=day_id,
        session_id=session_id,
        exercise_id=exercise_id,
    )
    if not ok:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exercise not found in session")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("", response_model=WorkoutOut)
def create_new_workout(
    payload: WorkoutCreate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    workout = log_workout(
        db,
        user_id=current_user.id,
        name=payload.name,
        date=payload.date,
        exercises=[exercise.model_dump() for exercise in payload.exercises],
    )
    return to_workout_out(workout)


@router.get("", response_model=list[WorkoutOut])
def get_my_workouts(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return [
        to_workout_out(workout)
        for workout in list_workouts(db, user_id=current_user.id)
    ]


@router.get("/{workout_id}", response_model=WorkoutOut)
def get_workout_detail(
    workout_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    workout = get_workout(db, user_id=current_user.id, workout_id=workout_id)
    if not workout:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workout not found")
    return to_workout_out(workout)


@router.delete("/{workout_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_workout(
    workout_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ok = delete_workout(db, user_id=current_user.id, workout_id=workout_id)
    if not ok:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workout not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
