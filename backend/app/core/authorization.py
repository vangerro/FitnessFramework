from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.trainer_client_link import LinkStatus, TrainerClientLink
from app.models.user import User


def require_trainer(user: User) -> None:
    if not user.trainer_username:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Trainer profile required",
        )


def require_client(user: User) -> None:
    if user.trainer_username:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only clients can connect to trainers",
        )


def get_active_link(
    db: Session, *, trainer_id: int, client_id: int
) -> TrainerClientLink | None:
    return (
        db.query(TrainerClientLink)
        .filter(
            TrainerClientLink.trainer_id == trainer_id,
            TrainerClientLink.client_id == client_id,
            TrainerClientLink.status == LinkStatus.ACTIVE,
        )
        .first()
    )


def require_active_client_link(
    db: Session, *, trainer_id: int, client_id: int
) -> TrainerClientLink:
    link = get_active_link(db, trainer_id=trainer_id, client_id=client_id)
    if not link:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client not found",
        )
    return link


def get_link_for_participant(
    db: Session, *, link_id: int, user_id: int
) -> TrainerClientLink | None:
    return (
        db.query(TrainerClientLink)
        .filter(
            TrainerClientLink.id == link_id,
            (
                (TrainerClientLink.trainer_id == user_id)
                | (TrainerClientLink.client_id == user_id)
            ),
        )
        .first()
    )
