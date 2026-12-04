"""Import all ORM models so Base.metadata is fully populated."""


def import_models() -> None:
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
