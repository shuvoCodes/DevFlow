import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import Project, Requirement, User
from app.schemas.schemas import RequirementCreate, RequirementOut, RequirementUpdate
from app.services.workflow import (
    create_notification,
    get_accessible_projects,
    log_activity,
    recalculate_requirement_and_project,
    require_project_access,
    requirement_to_out,
)

router = APIRouter(prefix="/requirements", tags=["Requirements"])


@router.get("", response_model=list[RequirementOut])
def list_requirements(
    project_id: Optional[int] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible_ids = [p.id for p in get_accessible_projects(db, current_user)]
    if not accessible_ids:
        return []

    query = db.query(Requirement).filter(Requirement.project_id.in_(accessible_ids))
    if project_id is not None:
        require_project_access(db, current_user, project_id)
        query = query.filter(Requirement.project_id == project_id)
    if status_filter:
        query = query.filter(Requirement.status == status_filter)
    reqs = query.order_by(Requirement.id.desc()).all()
    return [requirement_to_out(r) for r in reqs]


@router.post("", response_model=RequirementOut, status_code=status.HTTP_201_CREATED)
def create_requirement(
    payload: RequirementCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == payload.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    require_project_access(db, current_user, project.id)

    req = Requirement(
        project_id=payload.project_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        business_purpose=payload.business_purpose.strip(),
        type=payload.type,
        priority=payload.priority,
        status=payload.status,
        acceptance_criteria=json.dumps([c.model_dump() for c in payload.acceptance_criteria]),
        created_by=current_user.id,
        deadline=payload.deadline,
    )
    db.add(req)
    db.flush()

    log_activity(
        db,
        user_id=current_user.id,
        project_id=project.id,
        action=f'{current_user.name} submitted requirement "{req.title}" ({req.type})',
    )
    if project.owner_id != current_user.id:
        create_notification(
            db,
            user_id=project.owner_id,
            notif_type="project",
            title="নতুন রিকোয়ারমেন্ট এসেছে",
            message=f'{current_user.name} "{project.name}" প্রজেক্টে নতুন রিকোয়ারমেন্ট যোগ করেছেন।',
        )
    recalculate_requirement_and_project(db, req.id)
    db.commit()
    db.refresh(req)
    return requirement_to_out(req)


@router.get("/{requirement_id}", response_model=RequirementOut)
def get_requirement(
    requirement_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = db.query(Requirement).filter(Requirement.id == requirement_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found")
    require_project_access(db, current_user, req.project_id)
    return requirement_to_out(req)


@router.patch("/{requirement_id}", response_model=RequirementOut)
def update_requirement(
    requirement_id: int,
    payload: RequirementUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = db.query(Requirement).filter(Requirement.id == requirement_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found")
    require_project_access(db, current_user, req.project_id)

    for field in ("title", "description", "business_purpose", "type", "priority", "status", "deadline"):
        val = getattr(payload, field)
        if val is not None:
            setattr(req, field, val)

    if payload.acceptance_criteria is not None:
        req.acceptance_criteria = json.dumps([c.model_dump() for c in payload.acceptance_criteria])

    recalculate_requirement_and_project(db, req.id)
    log_activity(
        db,
        user_id=current_user.id,
        project_id=req.project_id,
        action=f'{current_user.name} updated requirement "{req.title}"',
    )
    db.commit()
    db.refresh(req)
    return requirement_to_out(req)


@router.delete("/{requirement_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_requirement(
    requirement_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = db.query(Requirement).filter(Requirement.id == requirement_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found")
    require_project_access(db, current_user, req.project_id)
    db.delete(req)
    db.commit()
