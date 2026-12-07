from sqlalchemy.orm import Session

from app.models.body_measurement import BodyMeasurement
from app.models.trainer_client_link import TrainerClientLink
from app.models.user import User
from app.models.weight import Weight
from app.models.workout import Workout
from app.models.workout_plan import WorkoutPlan
from app.models.workout_session import WorkoutSession


def _fill_blank_profile(keeper: User, duplicate: User) -> None:
    if keeper.height_cm is None and duplicate.height_cm is not None:
        keeper.height_cm = duplicate.height_cm
    if keeper.birthday is None and duplicate.birthday is not None:
        keeper.birthday = duplicate.birthday
    if keeper.stored_age is None and duplicate.stored_age is not None:
        keeper.stored_age = duplicate.stored_age
    if not keeper.display_name and duplicate.display_name:
        keeper.display_name = duplicate.display_name
    if not keeper.trainer_username and duplicate.trainer_username:
        keeper.trainer_username = duplicate.trainer_username


def _move_owned_rows(db: Session, keeper: User, duplicate: User) -> None:
    for model in (Weight, BodyMeasurement, WorkoutPlan, Workout, WorkoutSession):
        db.query(model).filter(model.user_id == duplicate.id).update(
            {model.user_id: keeper.id},
            synchronize_session=False,
        )

    links = (
        db.query(TrainerClientLink)
        .filter(
            (TrainerClientLink.trainer_id == duplicate.id)
            | (TrainerClientLink.client_id == duplicate.id)
        )
        .all()
    )
    for link in links:
        trainer_id = keeper.id if link.trainer_id == duplicate.id else link.trainer_id
        client_id = keeper.id if link.client_id == duplicate.id else link.client_id
        if trainer_id == client_id:
            db.delete(link)
            continue
        clash = (
            db.query(TrainerClientLink)
            .filter(
                TrainerClientLink.trainer_id == trainer_id,
                TrainerClientLink.client_id == client_id,
                TrainerClientLink.id != link.id,
            )
            .first()
        )
        if clash is not None:
            db.delete(link)
            continue
        link.trainer_id = trainer_id
        link.client_id = client_id


def merge_case_duplicate_users(db: Session) -> None:
    grouped: dict[str, list[User]] = {}
    for user in db.query(User).order_by(User.id.asc()).all():
        grouped.setdefault(user.email.strip().lower(), []).append(user)

    for email, users in grouped.items():
        keeper = users[0]
        for duplicate in users[1:]:
            _fill_blank_profile(keeper, duplicate)
            _move_owned_rows(db, keeper, duplicate)
            db.flush()
            db.delete(duplicate)
        keeper.email = email
    db.commit()
