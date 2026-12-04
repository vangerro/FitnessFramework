from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.body_measurement import BodyMeasurement
from app.schemas.body_measurement import MEASUREMENT_FIELDS, BodyMeasurementCreate, BodyMeasurementOut

router = APIRouter()


def _owned_measurement(db: Session, *, user_id: int, measurement_id: int) -> BodyMeasurement | None:
    return (
        db.query(BodyMeasurement)
        .filter(BodyMeasurement.user_id == user_id, BodyMeasurement.id == measurement_id)
        .first()
    )


@router.post("", response_model=BodyMeasurementOut)
def add_measurement(
    payload: BodyMeasurementCreate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    measurement = BodyMeasurement(
        user_id=current_user.id,
        date=payload.date,
        **{field: getattr(payload, field) for field in MEASUREMENT_FIELDS},
    )
    db.add(measurement)
    db.commit()
    db.refresh(measurement)
    return measurement


@router.get("", response_model=list[BodyMeasurementOut])
def list_measurements(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(BodyMeasurement)
        .filter(BodyMeasurement.user_id == current_user.id)
        .order_by(BodyMeasurement.date.asc(), BodyMeasurement.id.asc())
        .all()
    )


@router.put("/{measurement_id}", response_model=BodyMeasurementOut)
def update_measurement(
    measurement_id: int,
    payload: BodyMeasurementCreate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    measurement = _owned_measurement(
        db, user_id=current_user.id, measurement_id=measurement_id
    )
    if measurement is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Measurement not found")
    measurement.date = payload.date
    for field in MEASUREMENT_FIELDS:
        setattr(measurement, field, getattr(payload, field))
    db.commit()
    db.refresh(measurement)
    return measurement


@router.delete("/{measurement_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_measurement(
    measurement_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    measurement = _owned_measurement(
        db, user_id=current_user.id, measurement_id=measurement_id
    )
    if measurement is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Measurement not found")
    db.delete(measurement)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
