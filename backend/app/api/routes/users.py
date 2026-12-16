from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, hash_password, require_admin
from app.models.entities import Role, User
from app.schemas.schemas import AdminUserCreate, RoleOut, UserOut, UserUpdate
from app.services.workflow import (
    create_notification,
    is_admin_user,
    log_activity,
    set_user_project_access,
    user_to_out,
)

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    users = db.query(User).order_by(User.id.asc()).all()
    return [user_to_out(db, u) for u in users]


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def admin_create_user(
    payload: AdminUserCreate,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="Email is already registered")

    requested_role = (payload.role_name or "developer").lower()
    if requested_role == "admin":
        raise HTTPException(
            status_code=400,
            detail="Another Admin cannot be created. Only Developer or Reviewer roles are allowed.",
        )
    if requested_role not in ("developer", "reviewer"):
        requested_role = "developer"

    role = db.query(Role).filter(Role.name == requested_role).first()
    if not role:
        role = Role(name=requested_role, description=f"{requested_role.title()} role")
        db.add(role)
        db.commit()
        db.refresh(role)

    user = User(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role_id=role.id,
        is_super_admin=False,
        phone=payload.phone,
        auth_provider="local",
    )
    db.add(user)
    db.flush()

    if payload.project_ids:
        set_user_project_access(db, user.id, payload.project_ids, granted_by=admin_user.id)

    create_notification(
        db,
        user_id=user.id,
        notif_type="success",
        title="অ্যাকাউন্ট তৈরি হয়েছে",
        message=f"Super Admin আপনাকে {role.name} হিসেবে যোগ করেছেন।",
    )
    log_activity(db, user_id=admin_user.id, action=f"Created user {user.name} ({role.name})")
    db.commit()
    db.refresh(user)
    return user_to_out(db, user)


@router.get("/roles", response_model=list[RoleOut])
def list_roles(db: Session = Depends(get_db)):
    return db.query(Role).order_by(Role.id.asc()).all()


@router.patch("/me", response_model=UserOut)
def update_my_profile(
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.email is not None and payload.email.lower() != current_user.email:
        exists = db.query(User).filter(User.email == payload.email.lower()).first()
        if exists:
            raise HTTPException(status_code=400, detail="Email already in use")
        current_user.email = payload.email.lower()
    if payload.phone is not None:
        current_user.phone = payload.phone
    if payload.avatar_url is not None:
        current_user.avatar_url = payload.avatar_url

    db.commit()
    db.refresh(current_user)
    return user_to_out(db, current_user)


@router.patch("/{user_id}", response_model=UserOut)
def admin_update_user(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if payload.name is not None:
        user.name = payload.name.strip()
    if payload.phone is not None:
        user.phone = payload.phone
    if payload.is_active is not None:
        if is_admin_user(user) and not payload.is_active:
            raise HTTPException(status_code=400, detail="Cannot deactivate Super Admin.")
        user.is_active = payload.is_active

    if payload.role_name is not None:
        next_role = payload.role_name.lower()
        if is_admin_user(user) and next_role != "admin":
            raise HTTPException(status_code=400, detail="Cannot change Super Admin's role.")
        if not is_admin_user(user) and next_role == "admin":
            raise HTTPException(status_code=400, detail="Another Admin cannot be created.")
        role = db.query(Role).filter(Role.name == next_role).first()
        if not role:
            raise HTTPException(status_code=400, detail="Invalid role name")
        user.role_id = role.id
        log_activity(db, user_id=admin_user.id, action=f"Updated {user.name}'s role to {role.name}")

    if payload.project_ids is not None and not is_admin_user(user):
        set_user_project_access(db, user.id, payload.project_ids, granted_by=admin_user.id)
        log_activity(db, user_id=admin_user.id, action=f"Updated project access for {user.name}")

    db.commit()
    db.refresh(user)
    return user_to_out(db, user)
