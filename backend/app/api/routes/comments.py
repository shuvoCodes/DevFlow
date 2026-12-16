from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import Comment, Requirement, Task, User
from app.schemas.schemas import CommentCreate, CommentOut
from app.services.workflow import (
    create_notification,
    get_accessible_projects,
    log_activity,
    require_project_access,
)

router = APIRouter(prefix="/comments", tags=["Comments"])


@router.get("", response_model=list[CommentOut])
def list_comments(
    task_id: Optional[int] = Query(default=None),
    requirement_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Comment)
    if task_id is not None:
        task = db.query(Task).filter(Task.id == task_id).first()
        if task:
            require_project_access(db, current_user, task.project_id)
        query = query.filter(Comment.task_id == task_id)
    elif requirement_id is not None:
        req = db.query(Requirement).filter(Requirement.id == requirement_id).first()
        if req:
            require_project_access(db, current_user, req.project_id)
        query = query.filter(Comment.requirement_id == requirement_id)
    else:
        accessible_ids = {p.id for p in get_accessible_projects(db, current_user)}
        task_ids = [t.id for t in db.query(Task).filter(Task.project_id.in_(accessible_ids)).all()] if accessible_ids else []
        req_ids = [r.id for r in db.query(Requirement).filter(Requirement.project_id.in_(accessible_ids)).all()] if accessible_ids else []
        query = query.filter((Comment.task_id.in_(task_ids)) | (Comment.requirement_id.in_(req_ids)))

    comments = query.order_by(Comment.id.asc()).all()
    return [
        CommentOut(
            id=c.id,
            user_id=c.user_id,
            author_name=c.author.name if c.author else "",
            author_role=c.author.role.name if c.author and c.author.role else "developer",
            task_id=c.task_id,
            requirement_id=c.requirement_id,
            body=c.body,
            created_at=c.created_at,
        )
        for c in comments
    ]


@router.post("", response_model=CommentOut, status_code=status.HTTP_201_CREATED)
def add_comment(
    payload: CommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.task_id is None and payload.requirement_id is None:
        raise HTTPException(status_code=400, detail="Either task_id or requirement_id is required")

    project_id = None
    if payload.task_id is not None:
        task = db.query(Task).filter(Task.id == payload.task_id).first()
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        require_project_access(db, current_user, task.project_id)
        project_id = task.project_id
        if task.assignee_id and task.assignee_id != current_user.id:
            create_notification(
                db,
                user_id=task.assignee_id,
                notif_type="info",
                title="প্রজেক্ট নতুন কমেন্ট এসেছে",
                message=f'{current_user.name} commented on "{task.title}": {payload.body[:80]}',
            )
    elif payload.requirement_id is not None:
        req = db.query(Requirement).filter(Requirement.id == payload.requirement_id).first()
        if not req:
            raise HTTPException(status_code=404, detail="Requirement not found")
        require_project_access(db, current_user, req.project_id)
        project_id = req.project_id

    comment = Comment(
        user_id=current_user.id,
        task_id=payload.task_id,
        requirement_id=payload.requirement_id,
        body=payload.body.strip(),
    )
    db.add(comment)
    log_activity(db, user_id=current_user.id, project_id=project_id, action=f"{current_user.name} posted a comment")
    db.commit()
    db.refresh(comment)

    return CommentOut(
        id=comment.id,
        user_id=comment.user_id,
        author_name=current_user.name,
        author_role=current_user.role.name if current_user.role else "developer",
        task_id=comment.task_id,
        requirement_id=comment.requirement_id,
        body=comment.body,
        created_at=comment.created_at,
    )
