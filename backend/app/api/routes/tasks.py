from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import Requirement, Task, TaskDependency, User
from app.schemas.schemas import TaskCreate, TaskOut, TaskUpdate
from app.services.workflow import (
    create_notification,
    get_accessible_projects,
    log_activity,
    recalculate_requirement_and_project,
    require_project_access,
    task_to_out,
)

router = APIRouter(prefix="/tasks", tags=["Tasks"])


@router.get("", response_model=list[TaskOut])
def list_tasks(
    project_id: Optional[int] = Query(default=None),
    requirement_id: Optional[int] = Query(default=None),
    assignee_id: Optional[int] = Query(default=None),
    mine: bool = Query(default=False),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accessible_ids = [p.id for p in get_accessible_projects(db, current_user)]
    if not accessible_ids:
        return []

    query = db.query(Task).filter(Task.project_id.in_(accessible_ids))
    if project_id is not None:
        require_project_access(db, current_user, project_id)
        query = query.filter(Task.project_id == project_id)
    if requirement_id is not None:
        query = query.filter(Task.requirement_id == requirement_id)
    if mine:
        query = query.filter(Task.assignee_id == current_user.id)
    elif assignee_id is not None:
        query = query.filter(Task.assignee_id == assignee_id)
    if status_filter:
        query = query.filter(Task.status == status_filter)

    tasks = query.order_by(Task.id.desc()).all()
    return [task_to_out(db, t) for t in tasks]


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = db.query(Requirement).filter(Requirement.id == payload.requirement_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found")
    require_project_access(db, current_user, req.project_id)

    task = Task(
        requirement_id=req.id,
        project_id=req.project_id,
        assignee_id=payload.assignee_id or current_user.id,
        reviewer_id=payload.reviewer_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        type=payload.type,
        priority=payload.priority,
        status=payload.status,
        estimated_hours=payload.estimated_hours,
        deadline=payload.deadline,
    )
    db.add(task)
    db.flush()

    for dep_id in payload.depends_on_task_ids:
        if dep_id != task.id:
            db.add(TaskDependency(task_id=task.id, depends_on_task_id=dep_id))

    if task.assignee_id and task.assignee_id != current_user.id:
        create_notification(
            db,
            user_id=task.assignee_id,
            notif_type="task",
            title="নতুন টাস্ক এসেছে",
            message=f'আপনাকে "{task.title}" টাস্কটি assign করা হয়েছে।',
        )

    log_activity(
        db,
        user_id=current_user.id,
        project_id=task.project_id,
        action=f'{current_user.name} created task "{task.title}" ({task.type})',
    )
    recalculate_requirement_and_project(db, req.id)
    db.commit()
    db.refresh(task)
    return task_to_out(db, task)


@router.get("/{task_id}", response_model=TaskOut)
def get_task(task_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    require_project_access(db, current_user, task.project_id)
    return task_to_out(db, task)


@router.patch("/{task_id}", response_model=TaskOut)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    require_project_access(db, current_user, task.project_id)

    old_assignee = task.assignee_id
    old_status = task.status

    for field in (
        "assignee_id",
        "reviewer_id",
        "title",
        "description",
        "type",
        "priority",
        "status",
        "estimated_hours",
        "actual_hours",
        "git_branch",
        "pr_url",
        "commit_url",
        "technical_notes",
        "deadline",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(task, field, val)

    if payload.assignee_id is not None and payload.assignee_id != old_assignee:
        create_notification(
            db,
            user_id=payload.assignee_id,
            notif_type="task",
            title="নতুন টাস্ক এসেছে",
            message=f'আপনাকে "{task.title}" টাস্কটি assign করা হয়েছে।',
        )

    if payload.status is not None and payload.status != old_status:
        log_activity(
            db,
            user_id=current_user.id,
            project_id=task.project_id,
            action=f'{current_user.name} updated "{task.title}" status to {payload.status}',
        )
        if payload.status == "Ready for Review" and task.reviewer_id:
            create_notification(
                db,
                user_id=task.reviewer_id,
                notif_type="review",
                title="রিভিউ অনুরোধ",
                message=f'{current_user.name} "{task.title}" টাস্কটি রিভিউয়ের জন্য জমা দিয়েছেন।',
            )

    recalculate_requirement_and_project(db, task.requirement_id)
    db.commit()
    db.refresh(task)
    return task_to_out(db, task)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    require_project_access(db, current_user, task.project_id)
    req_id = task.requirement_id
    project_id = task.project_id
    title = task.title
    db.query(TaskDependency).filter(
        (TaskDependency.task_id == task.id) | (TaskDependency.depends_on_task_id == task.id)
    ).delete(synchronize_session=False)
    db.delete(task)
    db.flush()
    log_activity(db, user_id=current_user.id, project_id=project_id, action=f'{current_user.name} deleted task "{title}"')
    recalculate_requirement_and_project(db, req_id)
    db.commit()
