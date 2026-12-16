from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.firebase import verify_firebase_id_token
from app.models.entities import Role, User

bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    if not hashed_password:
        return False
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False


def create_access_token_with_expiry(
    user_id: int, email: str, role_name: str, expires_minutes: Optional[int] = None
) -> tuple[str, datetime]:
    settings = get_settings()
    expire_delta = timedelta(minutes=expires_minutes or settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    expires_at = datetime.now(timezone.utc) + expire_delta
    payload = {
        "sub": str(user_id),
        "email": email,
        "role": role_name,
        "exp": expires_at,
    }
    token = jwt.encode(payload, settings.SECRET_KEY, algorithm="HS256")
    return token, expires_at


def create_access_token(user_id: int, email: str, role_name: str, expires_minutes: Optional[int] = None) -> str:
    token, _ = create_access_token_with_expiry(user_id, email, role_name, expires_minutes)
    return token


def decode_local_token(token: str) -> Optional[dict]:
    settings = get_settings()
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None


def get_token_expiry(credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme)) -> Optional[datetime]:
    if not credentials or not credentials.credentials:
        return None
    payload = decode_local_token(credentials.credentials)
    exp = payload.get("exp") if payload else None
    if isinstance(exp, (int, float)):
        return datetime.fromtimestamp(exp, tz=timezone.utc)
    return None


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided",
        )

    token = credentials.credentials

    # 1. Try local JWT first
    payload = decode_local_token(token)
    if payload and payload.get("sub"):
        user = db.query(User).filter(User.id == int(payload["sub"])).first()
        if user and user.is_active:
            return user

    # 2. Try Firebase ID token verification
    firebase_claims = verify_firebase_id_token(token)
    if firebase_claims:
        uid = firebase_claims.get("uid")
        email = firebase_claims.get("email")
        user = db.query(User).filter(User.firebase_uid == uid).first()
        if not user and email:
            user = db.query(User).filter(User.email == email).first()
            if user and not user.firebase_uid:
                user.firebase_uid = uid
                db.commit()
                db.refresh(user)
        if not user:
            dev_role = db.query(Role).filter(Role.name == "developer").first()
            user = User(
                firebase_uid=uid,
                name=firebase_claims.get("name") or (email.split("@")[0] if email else "Developer"),
                email=email or f"{uid}@firebase.local",
                role_id=dev_role.id if dev_role else 2,
                is_super_admin=False,
                avatar_url=firebase_claims.get("picture"),
                auth_provider="firebase",
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        if user.is_active:
            return user

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication token",
    )


def require_roles(*allowed_roles: str):
    def role_dependency(current_user: User = Depends(get_current_user)) -> User:
        role_name = "admin" if current_user.is_super_admin else (current_user.role.name if current_user.role else "developer")
        if role_name not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires one of roles: {', '.join(allowed_roles)}",
            )
        return current_user

    return role_dependency


require_admin = require_roles("admin")
require_reviewer_or_admin = require_roles("admin", "reviewer")
