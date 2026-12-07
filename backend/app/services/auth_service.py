from datetime import timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.user import User
from app.core.security import get_password_hash, verify_password, create_access_token

def create_user(db: Session, email: str, password: str):
    hashed_password = get_password_hash(password)
    user = User(email=email.strip().lower(), hashed_password=hashed_password)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

def authenticate_user(db: Session, email: str, password: str):
    user = (
        db.query(User)
        .filter(func.lower(User.email) == email.strip().lower())
        .order_by(User.id.asc())
        .first()
    )
    if not user:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    return user

def login_access_token(user: User, *, remember: bool = True):
    lifetime = timedelta(days=30) if remember else timedelta(hours=12)
    return create_access_token({"sub": str(user.id)}, expires_delta=lifetime)
