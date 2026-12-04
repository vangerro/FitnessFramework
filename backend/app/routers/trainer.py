from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.authorization import (
    get_link_for_participant,
    require_active_client_link,
    require_client,
    require_trainer,
)
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.body_measurement import BodyMeasurementOut
from app.schemas.trainer import (
    ClientDetailOut,
    ClientSummaryOut,
    ClientWorkoutsOut,
    ConnectionCreate,
    ConnectionOut,
    ConnectionRespond,
    TrainerLookupOut,
    TrainerProfileCreate,
    TrainerProfileOut,
    TrainerProfileUpdate,
)
from app.schemas.weight import WeightOut
from app.schemas.workout import PlanOut, WeekReviewOut, WorkoutOut
from app.services import trainer_service
from app.services.workout_service import to_workout_out

router = APIRouter()


def _connection_out(db: Session, link) -> ConnectionOut:
    trainer = db.query(User).filter(User.id == link.trainer_id).first()
    client = db.query(User).filter(User.id == link.client_id).first()
    return ConnectionOut(
        id=link.id,
        trainer_id=link.trainer_id,
        client_id=link.client_id,
        status=link.status,
        requested_at=link.requested_at,
        responded_at=link.responded_at,
        trainer_username=trainer.trainer_username if trainer else None,
        trainer_display_name=trainer.display_name if trainer else None,
        client_email=client.email if client else None,
        client_display_name=client.display_name if client else None,
    )


@router.post("/profile", response_model=TrainerProfileOut)
def create_trainer_profile(
    payload: TrainerProfileCreate,
    current_user: User = Depends(get_current_user),
):
    _ = payload
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Trainer profile can only be created during registration",
    )


@router.get("/profile", response_model=TrainerProfileOut)
def get_trainer_profile(
    current_user: User = Depends(get_current_user),
):
    require_trainer(current_user)
    return TrainerProfileOut(
        trainer_username=current_user.trainer_username,
        display_name=current_user.display_name,
    )


@router.patch("/profile", response_model=TrainerProfileOut)
def patch_trainer_profile(
    payload: TrainerProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_trainer(current_user)
    user = trainer_service.update_trainer_profile(
        db, user=current_user, display_name=payload.display_name
    )
    return TrainerProfileOut(
        trainer_username=user.trainer_username,
        display_name=user.display_name,
    )


@router.get("/lookup/{username}", response_model=TrainerLookupOut)
def lookup_trainer(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_client(current_user)
    trainer = trainer_service.lookup_trainer(db, username=username)
    return TrainerLookupOut(
        trainer_username=trainer.trainer_username,
        display_name=trainer.display_name,
    )


@router.post("/connections", response_model=ConnectionOut, status_code=status.HTTP_201_CREATED)
def request_connection(
    payload: ConnectionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_client(current_user)
    link = trainer_service.create_connection_request(
        db, client=current_user, trainer_username=payload.trainer_username
    )
    return _connection_out(db, link)


@router.get("/connections/incoming", response_model=list[ConnectionOut])
def list_incoming_connections(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_trainer(current_user)
    links = trainer_service.list_incoming_pending(db, trainer_id=current_user.id)
    return [_connection_out(db, link) for link in links]


@router.get("/connections/outgoing", response_model=list[ConnectionOut])
def list_outgoing_connections(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_client(current_user)
    links = trainer_service.list_outgoing_connections(db, client_id=current_user.id)
    return [_connection_out(db, link) for link in links]


@router.patch("/connections/{link_id}", response_model=ConnectionOut)
def respond_connection(
    link_id: int,
    payload: ConnectionRespond,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_trainer(current_user)
    link = trainer_service.respond_to_connection(
        db,
        trainer=current_user,
        link_id=link_id,
        action=payload.action.value,
    )
    return _connection_out(db, link)


@router.delete("/connections/{link_id}", response_model=ConnectionOut)
def revoke_connection(
    link_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    link = get_link_for_participant(db, link_id=link_id, user_id=current_user.id)
    if not link:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Connection not found",
        )
    link = trainer_service.revoke_connection(db, link=link)
    return _connection_out(db, link)


@router.get("/clients", response_model=list[ClientSummaryOut])
def list_clients(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_trainer(current_user)
    summaries = trainer_service.list_active_clients(db, trainer_id=current_user.id)
    return [ClientSummaryOut(**s) for s in summaries]


@router.get("/clients/{client_id}", response_model=ClientDetailOut)
def get_client(
    client_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_trainer(current_user)
    detail = trainer_service.get_client_detail(
        db, trainer_id=current_user.id, client_id=client_id
    )
    return ClientDetailOut(**detail)


@router.get("/clients/{client_id}/weight", response_model=list[WeightOut])
def get_client_weight(
    client_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_trainer(current_user)
    require_active_client_link(db, trainer_id=current_user.id, client_id=client_id)
    return trainer_service.list_client_weights(db, client_id=client_id)


@router.get("/clients/{client_id}/measurements", response_model=list[BodyMeasurementOut])
def get_client_measurements(
    client_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_trainer(current_user)
    require_active_client_link(db, trainer_id=current_user.id, client_id=client_id)
    return trainer_service.list_client_measurements(db, client_id=client_id)


@router.get("/clients/{client_id}/plans", response_model=list[PlanOut])
def get_client_plans(
    client_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_trainer(current_user)
    require_active_client_link(db, trainer_id=current_user.id, client_id=client_id)
    return trainer_service.list_client_plans(db, client_id=client_id)


@router.get("/clients/{client_id}/review", response_model=WeekReviewOut)
def get_client_week_review(
    client_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_trainer(current_user)
    require_active_client_link(db, trainer_id=current_user.id, client_id=client_id)
    return trainer_service.client_week_review(db, client_id=client_id)


@router.get("/clients/{client_id}/workouts", response_model=ClientWorkoutsOut)
def get_client_workouts(
    client_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_trainer(current_user)
    require_active_client_link(db, trainer_id=current_user.id, client_id=client_id)
    workouts = trainer_service.list_client_workouts(db, client_id=client_id)
    return ClientWorkoutsOut(workouts=[to_workout_out(workout) for workout in workouts])


@router.get("/clients/{client_id}/workouts/{workout_id}", response_model=WorkoutOut)
def get_client_workout_detail(
    client_id: int,
    workout_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_trainer(current_user)
    workout = trainer_service.get_client_workout(
        db,
        trainer_id=current_user.id,
        client_id=client_id,
        workout_id=workout_id,
    )
    return to_workout_out(workout)
