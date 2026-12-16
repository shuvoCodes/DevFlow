from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_admin
from app.models.entities import Project, ProjectAccess, User
from app.schemas.schemas import ProjectCreate, ProjectOut, ProjectUpdate
from app.services.workflow import (
    get_accessible_projects,
    is_admin_user,
    log_activity,
    project_to_out,
    require_project_access,
)

router = APIRouter(prefix="/projects", tags=["Projects"])


@router.get("", response_model=list[ProjectOut])
def list_projects(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    projects = get_accessible_projects(db, current_user)
    return [project_to_out(db, p) for p in projects]


@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    project = Project(
        name=payload.name.strip(),
        subtitle=payload.subtitle.strip(),
        description=payload.description.strip(),
        icon=payload.icon,
        owner_id=admin_user.id,
        status=payload.status,
        progress=0,
    )
    db.add(project)
    db.flush()

    for uid in set(payload.member_user_ids or []):
        target = db.query(User).filter(User.id == uid).first()
        if target and not is_admin_user(target):
            db.add(ProjectAccess(project_id=project.id, user_id=target.id, granted_by=admin_user.id))

    log_activity(db, user_id=admin_user.id, project_id=project.id, action=f'Created project "{project.name}"')
    db.commit()
    db.refresh(project)
    return project_to_out(db, project)


@router.get("/{project_id}", response_model=ProjectOut)
def get_project(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    require_project_access(db, current_user, project.id)
    return project_to_out(db, project)


@router.patch("/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: int,
    payload: ProjectUpdate,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    for field in ("name", "subtitle", "description", "icon", "status"):
        val = getattr(payload, field)
        if val is not None:
            setattr(project, field, val)

    if payload.member_user_ids is not None:
        db.query(ProjectAccess).filter(ProjectAccess.project_id == project.id).delete()
        for uid in set(payload.member_user_ids):
            target = db.query(User).filter(User.id == uid).first()
            if target and not is_admin_user(target):
                db.add(ProjectAccess(project_id=project.id, user_id=target.id, granted_by=admin_user.id))

    log_activity(db, user_id=admin_user.id, project_id=project.id, action=f'Updated project "{project.name}"')
    db.commit()
    db.refresh(project)
    return project_to_out(db, project)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    db.delete(project)
    db.commit()
