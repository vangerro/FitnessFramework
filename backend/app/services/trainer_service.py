import re
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.body_measurement import BodyMeasurement
from app.models.trainer_client_link import LinkStatus, TrainerClientLink
from app.models.user import User
from app.models.weight import Weight
from app.models.workout_session import WorkoutSession
from app.services import plan_service, workout_service

TRAINER_USERNAME_RE = re.compile(r"^[a-z0-9_]{3,30}$")


def normalize_trainer_username(username: str) -> str:
    return username.strip().lower()


def enable_trainer_profile(
    db: Session,
    *,
    user: User,
    trainer_username: str,
    display_name: str | None,
) -> User:
    username = normalize_trainer_username(trainer_username)
    if not TRAINER_USERNAME_RE.fullmatch(username):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Username must be 3–30 characters: lowercase letters, numbers, underscores",
        )
    if user.trainer_username:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Trainer profile already enabled",
        )
    existing = (
        db.query(User).filter(User.trainer_username == username).first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Trainer username already taken",
        )
    user.trainer_username = username
    user.display_name = display_name
    db.commit()
    db.refresh(user)
    return user


def update_trainer_profile(
    db: Session, *, user: User, display_name: str | None
) -> User:
    user.display_name = display_name
    db.commit()
    db.refresh(user)
    return user


def lookup_trainer(db: Session, *, username: str) -> User:
    normalized = normalize_trainer_username(username)
    trainer = db.query(User).filter(User.trainer_username == normalized).first()
    if not trainer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Trainer not found",
        )
    return trainer


def create_connection_request(
    db: Session, *, client: User, trainer_username: str
) -> TrainerClientLink:
    if client.trainer_username:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only clients can connect to trainers",
        )
    trainer = lookup_trainer(db, username=trainer_username)
    if trainer.id == client.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot connect to yourself",
        )
    existing = (
        db.query(TrainerClientLink)
        .filter(
            TrainerClientLink.trainer_id == trainer.id,
            TrainerClientLink.client_id == client.id,
        )
        .first()
    )
    if existing:
        if existing.status in (LinkStatus.PENDING, LinkStatus.ACTIVE):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Connection already exists",
            )
        if existing.status == LinkStatus.REJECTED:
            existing.status = LinkStatus.PENDING
            existing.requested_at = datetime.now(timezone.utc)
            existing.responded_at = None
            db.commit()
            db.refresh(existing)
            return existing
        if existing.status == LinkStatus.REVOKED:
            existing.status = LinkStatus.PENDING
            existing.requested_at = datetime.now(timezone.utc)
            existing.responded_at = None
            db.commit()
            db.refresh(existing)
            return existing
    link = TrainerClientLink(
        trainer_id=trainer.id,
        client_id=client.id,
        status=LinkStatus.PENDING,
    )
    db.add(link)
    db.commit()
    db.refresh(link)
    return link


def list_incoming_pending(db: Session, *, trainer_id: int) -> list[TrainerClientLink]:
    return (
        db.query(TrainerClientLink)
        .filter(
            TrainerClientLink.trainer_id == trainer_id,
            TrainerClientLink.status == LinkStatus.PENDING,
        )
        .order_by(TrainerClientLink.requested_at.desc())
        .all()
    )


def list_outgoing_connections(db: Session, *, client_id: int) -> list[TrainerClientLink]:
    return (
        db.query(TrainerClientLink)
        .filter(TrainerClientLink.client_id == client_id)
        .order_by(TrainerClientLink.requested_at.desc())
        .all()
    )


def respond_to_connection(
    db: Session,
    *,
    trainer: User,
    link_id: int,
    action: str,
) -> TrainerClientLink:
    link = (
        db.query(TrainerClientLink)
        .filter(
            TrainerClientLink.id == link_id,
            TrainerClientLink.trainer_id == trainer.id,
        )
        .first()
    )
    if not link:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Connection not found",
        )
    if link.status != LinkStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Connection is not pending",
        )
    now = datetime.now(timezone.utc)
    if action == "accept":
        link.status = LinkStatus.ACTIVE
    else:
        link.status = LinkStatus.REJECTED
    link.responded_at = now
    db.commit()
    db.refresh(link)
    return link


def revoke_connection(db: Session, *, link: TrainerClientLink) -> TrainerClientLink:
    if link.status not in (LinkStatus.PENDING, LinkStatus.ACTIVE):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Connection cannot be revoked",
        )
    link.status = LinkStatus.REVOKED
    link.responded_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(link)
    return link


def list_active_clients(db: Session, *, trainer_id: int) -> list[dict]:
    links = (
        db.query(TrainerClientLink)
        .filter(
            TrainerClientLink.trainer_id == trainer_id,
            TrainerClientLink.status == LinkStatus.ACTIVE,
        )
        .order_by(TrainerClientLink.responded_at.desc())
        .all()
    )
    summaries: list[dict] = []
    for link in links:
        client = db.query(User).filter(User.id == link.client_id).first()
        if not client:
            continue
        latest_weight = (
            db.query(Weight)
            .filter(Weight.user_id == client.id)
            .order_by(Weight.date.desc(), Weight.id.desc())
            .first()
        )
        session_count = (
            db.query(func.count(WorkoutSession.id))
            .filter(WorkoutSession.user_id == client.id)
            .scalar()
        ) or 0
        summaries.append(
            {
                "client_id": client.id,
                "email": client.email,
                "display_name": client.display_name,
                "height_cm": client.height_cm,
                "age": client.age,
                "latest_weight": float(latest_weight.weight) if latest_weight else None,
                "latest_weight_date": latest_weight.date if latest_weight else None,
                "recent_session_count": int(session_count),
                "linked_at": link.responded_at,
            }
        )
    return summaries


def get_client_detail(
    db: Session, *, trainer_id: int, client_id: int
) -> dict:
    link = (
        db.query(TrainerClientLink)
        .filter(
            TrainerClientLink.trainer_id == trainer_id,
            TrainerClientLink.client_id == client_id,
            TrainerClientLink.status == LinkStatus.ACTIVE,
        )
        .first()
    )
    if not link:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client not found",
        )
    client = db.query(User).filter(User.id == client_id).first()
    if not client:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client not found",
        )
    return {
        "client_id": client.id,
        "email": client.email,
        "display_name": client.display_name,
        "height_cm": client.height_cm,
        "age": client.age,
        "link_status": link.status,
        "linked_at": link.responded_at,
    }


def list_client_weights(db: Session, *, client_id: int) -> list[Weight]:
    return (
        db.query(Weight)
        .filter(Weight.user_id == client_id)
        .order_by(Weight.date.asc(), Weight.id.asc())
        .all()
    )


def list_client_measurements(db: Session, *, client_id: int) -> list[BodyMeasurement]:
    return (
        db.query(BodyMeasurement)
        .filter(BodyMeasurement.user_id == client_id)
        .order_by(BodyMeasurement.date.asc(), BodyMeasurement.id.asc())
        .all()
    )


def list_client_workouts(db: Session, *, client_id: int):
    return workout_service.list_workouts(db, user_id=client_id)


def list_client_plans(db: Session, *, client_id: int):
    return [
        plan_service.to_plan_out(plan)
        for plan in plan_service.list_plans(db, user_id=client_id)
    ]


def client_week_review(db: Session, *, client_id: int):
    return plan_service.week_review(db, user_id=client_id)


def get_client_workout(
    db: Session, *, trainer_id: int, client_id: int, workout_id: int
):
    link = (
        db.query(TrainerClientLink)
        .filter(
            TrainerClientLink.trainer_id == trainer_id,
            TrainerClientLink.client_id == client_id,
            TrainerClientLink.status == LinkStatus.ACTIVE,
        )
        .first()
    )
    if not link:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client not found",
        )

    workout = workout_service.get_workout(
        db, user_id=client_id, workout_id=workout_id
    )
    if not workout:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workout not found",
        )
    return workout
