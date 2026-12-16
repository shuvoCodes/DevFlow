from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import Subtask, Task, User
from app.schemas.schemas import SubtaskCreate, SubtaskOut, SubtaskUpdate
from app.services.workflow import log_activity, require_project_access, subtask_to_out

router = APIRouter(tags=["Subtasks"])


@router.get("/tasks/{task_id}/subtasks", response_model=list[SubtaskOut])
def list_subtasks(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    require_project_access(db, current_user, task.project_id)
    items = db.query(Subtask).filter(Subtask.task_id == task_id).order_by(Subtask.id.asc()).all()
    return [subtask_to_out(st) for st in items]


@router.post("/tasks/{task_id}/subtasks", response_model=SubtaskOut, status_code=status.HTTP_201_CREATED)
def create_subtask(
    task_id: int,
    payload: SubtaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    require_project_access(db, current_user, task.project_id)

    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Sub-task title is required")

    subtask = Subtask(
        task_id=task.id,
        title=title,
        is_completed=payload.is_completed,
        created_by=current_user.id,
    )
    db.add(subtask)
    log_activity(
        db,
        user_id=current_user.id,
        project_id=task.project_id,
        action=f'{current_user.name} added sub-task "{title}" to "{task.title}"',
    )
    db.commit()
    db.refresh(subtask)
    return subtask_to_out(subtask)


@router.patch("/subtasks/{subtask_id}", response_model=SubtaskOut)
def update_subtask(
    subtask_id: int,
    payload: SubtaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    subtask = db.query(Subtask).filter(Subtask.id == subtask_id).first()
    if not subtask:
        raise HTTPException(status_code=404, detail="Sub-task not found")

    task = db.query(Task).filter(Task.id == subtask.task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Parent task not found")
    require_project_access(db, current_user, task.project_id)

    if payload.title is not None:
        cleaned = payload.title.strip()
        if not cleaned:
            raise HTTPException(status_code=400, detail="Sub-task title cannot be empty")
        subtask.title = cleaned
    if payload.is_completed is not None:
        subtask.is_completed = payload.is_completed

    db.commit()
    db.refresh(subtask)
    return subtask_to_out(subtask)


@router.delete("/subtasks/{subtask_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_subtask(
    subtask_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    subtask = db.query(Subtask).filter(Subtask.id == subtask_id).first()
    if not subtask:
        raise HTTPException(status_code=404, detail="Sub-task not found")

    task = db.query(Task).filter(Task.id == subtask.task_id).first()
    if task:
        require_project_access(db, current_user, task.project_id)
        log_activity(
            db,
            user_id=current_user.id,
            project_id=task.project_id,
            action=f'{current_user.name} deleted sub-task "{subtask.title}"',
        )
    db.delete(subtask)
    db.commit()
