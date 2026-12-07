import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import inspect, text

from app.core.database import SessionLocal, engine
from app.db.base import Base
from app.routers import auth, users, weight, body_measurement, workouts, trainer


def _import_models() -> None:
    # Register all ORM tables on Base.metadata before create_all().
    import app.models.body_measurement  # noqa: F401
    import app.models.exercise  # noqa: F401
    import app.models.exercise_set_log  # noqa: F401
    import app.models.exercise_set_target  # noqa: F401
    import app.models.user  # noqa: F401
    import app.models.trainer_client_link  # noqa: F401
    import app.models.weight  # noqa: F401
    import app.models.workout  # noqa: F401
    import app.models.workout_plan  # noqa: F401
    import app.models.workout_session  # noqa: F401


def _ensure_workout_tracking_schema() -> None:
    """Create new workout-tracking tables and backfill required workout columns."""
    _import_models()
    Base.metadata.create_all(bind=engine)
    _ensure_user_birthday()

    inspector = inspect(engine)
    statements: list[str] = []
    if "workouts" not in inspector.get_table_names():
        if "body_measurements" in inspector.get_table_names():
            _ensure_measurement_columns(inspector, statements)
        if statements:
            with engine.begin() as connection:
                for statement in statements:
                    connection.execute(text(statement))
        return

    workout_columns = {column["name"] for column in inspector.get_columns("workouts")}
    if "plan_id" not in workout_columns:
        statements.append("ALTER TABLE workouts ADD COLUMN plan_id INTEGER")
    if "day_number" not in workout_columns:
        statements.append("ALTER TABLE workouts ADD COLUMN day_number INTEGER")
    if "archived" not in workout_columns:
        statements.append(
            "ALTER TABLE workouts ADD COLUMN archived BOOLEAN NOT NULL DEFAULT FALSE"
        )
    if "exercises" in inspector.get_table_names():
        exercise_columns = {column["name"] for column in inspector.get_columns("exercises")}
        if "archived" not in exercise_columns:
            statements.append(
                "ALTER TABLE exercises ADD COLUMN archived BOOLEAN NOT NULL DEFAULT FALSE"
            )

    if "body_measurements" in inspector.get_table_names():
        _ensure_measurement_columns(inspector, statements)

    if not statements:
        return

    with engine.begin() as connection:
        for statement in statements:
            connection.execute(text(statement))


def _ensure_user_birthday() -> None:
    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        return
    columns = {column["name"] for column in inspector.get_columns("users")}
    if "birthday" in columns:
        return
    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE users ADD COLUMN birthday DATE"))


def _ensure_measurement_columns(inspector, statements: list[str]) -> None:
    columns = {column["name"]: column for column in inspector.get_columns("body_measurements")}
    missing = [name for name in ("shoulder", "legs", "calves") if name not in columns]
    locked = [
        name
        for name in ("chest", "waist", "arms")
        if name in columns and columns[name].get("nullable") is False
    ]
    if engine.dialect.name == "sqlite" and locked:
        _rebuild_sqlite_measurements(columns)
        return
    for name in missing:
        statements.append(f"ALTER TABLE body_measurements ADD COLUMN {name} NUMERIC(5, 2)")
    if engine.dialect.name != "postgresql":
        return
    for name in locked:
        statements.append(f"ALTER TABLE body_measurements ALTER COLUMN {name} DROP NOT NULL")


def _rebuild_sqlite_measurements(columns: dict) -> None:
    present = [name for name in ("chest", "waist", "arms", "shoulder", "legs", "calves") if name in columns]
    copied = ", ".join(present)
    with engine.begin() as connection:
        connection.execute(text("DROP TABLE IF EXISTS body_measurements_new"))
        connection.execute(
            text(
                """
                CREATE TABLE body_measurements_new (
                    id INTEGER PRIMARY KEY,
                    user_id INTEGER NOT NULL,
                    date DATE NOT NULL,
                    chest NUMERIC(5, 2),
                    waist NUMERIC(5, 2),
                    arms NUMERIC(5, 2),
                    shoulder NUMERIC(5, 2),
                    legs NUMERIC(5, 2),
                    calves NUMERIC(5, 2)
                )
                """
            )
        )
        connection.execute(
            text(
                f"INSERT INTO body_measurements_new (id, user_id, date, {copied}) "
                f"SELECT id, user_id, date, {copied} FROM body_measurements"
            )
        )
        connection.execute(text("DROP TABLE body_measurements"))
        connection.execute(text("ALTER TABLE body_measurements_new RENAME TO body_measurements"))
        connection.execute(text("CREATE INDEX IF NOT EXISTS ix_body_measurements_id ON body_measurements (id)"))


def _ensure_one_account_per_email() -> None:
    _import_models()
    if "users" not in inspect(engine).get_table_names():
        return
    from app.services.account_identity import merge_case_duplicate_users

    db = SessionLocal()
    try:
        merge_case_duplicate_users(db)
    finally:
        db.close()
    with engine.begin() as connection:
        connection.execute(
            text(
                "CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower "
                "ON users (lower(email))"
            )
        )


@asynccontextmanager
async def lifespan(app: FastAPI):
    _ensure_workout_tracking_schema()
    if os.getenv("AUTO_CREATE_SCHEMA", "").lower() in ("1", "true", "yes"):
        _import_models()
        Base.metadata.create_all(bind=engine)
    _ensure_one_account_per_email()
    yield


app = FastAPI(title="FitnessFramework API", lifespan=lifespan)

app.include_router(auth.router, prefix="/auth", tags=["auth"])
app.include_router(users.router, prefix="/users", tags=["users"])
app.include_router(weight.router, prefix="/weight", tags=["weight"])
app.include_router(body_measurement.router, prefix="/measurements", tags=["body_measurements"])
app.include_router(workouts.router, prefix="/workouts", tags=["workouts"])
app.include_router(trainer.router, prefix="/trainer", tags=["trainer"])

@app.get("/health")
def health():
    return {"status": "ok"}
