from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    create_access_token_with_expiry,
    get_current_user,
    get_token_expiry,
    hash_password,
    verify_password,
)
from app.models.entities import Role, User
from app.schemas.schemas import (
    SuperAdminSetup,
    TokenResponse,
    UserCreate,
    UserLogin,
    UserOut,
)
from app.services.workflow import (
    create_notification,
    has_super_admin,
    is_admin_user,
    log_activity,
    user_to_out,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _ensure_role(db: Session, role_name: str) -> Role:
    role = db.query(Role).filter(Role.name == role_name).first()
    if not role:
        role = Role(name=role_name, description=f"{role_name.title()} role")
        db.add(role)
        db.commit()
        db.refresh(role)
    return role


@router.get("/status")
def auth_status(db: Session = Depends(get_db)):
    return {
        "has_admin": has_super_admin(db),
        "total_users": db.query(User).count(),
    }


@router.post("/setup-admin", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def setup_super_admin(payload: SuperAdminSetup, db: Session = Depends(get_db)):
    if has_super_admin(db):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super Admin already exists. Only one Super Admin is allowed.",
        )

    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="Email is already registered")

    admin_role = _ensure_role(db, "admin")
    user = User(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role_id=admin_role.id,
        is_super_admin=True,
        phone=payload.phone,
        auth_provider="local",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    create_notification(
        db,
        user_id=user.id,
        notif_type="success",
        title="Super Admin অ্যাকাউন্ট তৈরি হয়েছে",
        message="আপনি এখন প্রজেক্ট তৈরি করতে, ইউজার যোগ করতে ও অ্যাক্সেস নির্ধারণ করতে পারবেন।",
    )
    log_activity(db, user_id=user.id, action=f"{user.name} initialized workspace as Super Admin")
    db.commit()

    token, expires_at = create_access_token_with_expiry(user.id, user.email, "admin")
    return TokenResponse(
        access_token=token,
        expires_at=expires_at,
        user=user_to_out(db, user, session_expires_at=expires_at),
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    if not has_super_admin(db):
        return setup_super_admin(
            SuperAdminSetup(
                name=payload.name,
                email=payload.email,
                password=payload.password,
                phone=payload.phone,
            ),
            db=db,
        )

    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="Email is already registered")

    # After Super Admin exists, no additional Admin can be created.
    # Super Admin decides user roles & project access.
    dev_role = _ensure_role(db, "developer")
    user = User(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role_id=dev_role.id,
        is_super_admin=False,
        phone=payload.phone,
        auth_provider="local",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    create_notification(
        db,
        user_id=user.id,
        notif_type="info",
        title="DevFlow-তে স্বাগতম!",
        message="Super Admin আপনার রোল এবং প্রজেক্ট অ্যাক্সেস নির্ধারণ করার পর প্রজেক্টগুলো দেখতে পারবেন।",
    )
    log_activity(db, user_id=user.id, action=f"{user.name} registered (awaiting Admin project access)")
    db.commit()

    token, expires_at = create_access_token_with_expiry(user.id, user.email, "developer")
    return TokenResponse(
        access_token=token,
        expires_at=expires_at,
        user=user_to_out(db, user, session_expires_at=expires_at),
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    if not has_super_admin(db):
        raise HTTPException(
            status_code=400,
            detail="No Super Admin exists yet. Please create the Super Admin account first.",
        )

    identifier = payload.email.strip().lower()
    user = db.query(User).filter((User.email == identifier) | (User.name.ilike(identifier))).first()
    if not user or not verify_password(payload.password, user.password_hash or ""):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated by Super Admin")

    role_name = "admin" if is_admin_user(user) else (user.role.name if user.role else "developer")
    token, expires_at = create_access_token_with_expiry(user.id, user.email, role_name)
    return TokenResponse(
        access_token=token,
        expires_at=expires_at,
        user=user_to_out(db, user, session_expires_at=expires_at),
    )


@router.get("/me", response_model=UserOut)
def get_me(
    current_user: User = Depends(get_current_user),
    token_expiry: Optional[datetime] = Depends(get_token_expiry),
    db: Session = Depends(get_db),
):
    return user_to_out(db, current_user, session_expires_at=token_expiry)
