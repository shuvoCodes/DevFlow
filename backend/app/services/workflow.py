import json
from datetime import datetime
from typing import Any, Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.entities import (
    ActivityLog,
    Notification,
    Project,
    ProjectAccess,
    Requirement,
    Subtask,
    Task,
    TaskDependency,
    User,
)
from app.schemas.schemas import (
    AcceptanceCriterion,
    ProjectOut,
    RequirementOut,
    SubtaskOut,
    TaskOut,
    UserOut,
)


def parse_acceptance_criteria(raw: str) -> list[AcceptanceCriterion]:
    try:
        items = json.loads(raw or "[]")
        return [
            AcceptanceCriterion(text=str(item.get("text", "")), done=bool(item.get("done", False)))
            if isinstance(item, dict)
            else AcceptanceCriterion(text=str(item), done=False)
            for item in items
        ]
    except Exception:
        return []


def is_admin_user(user: Optional[User]) -> bool:
    if not user:
        return False
    role_name = user.role.name if user.role else "developer"
    return bool(user.is_super_admin) or role_name == "admin"


def has_super_admin(db: Session) -> bool:
    users = db.query(User).all()
    return any(is_admin_user(u) for u in users)


def get_user_project_ids(db: Session, user_id: int) -> list[int]:
    rows = db.query(ProjectAccess).filter(ProjectAccess.user_id == user_id).all()
    return [r.project_id for r in rows]


def set_user_project_access(db: Session, user_id: int, project_ids: list[int], granted_by: int) -> None:
    db.query(ProjectAccess).filter(ProjectAccess.user_id == user_id).delete()
    valid_ids = {p.id for p in db.query(Project.id).all()}
    seen: set[int] = set()
    for pid in project_ids:
        if pid in valid_ids and pid not in seen:
            seen.add(pid)
            db.add(ProjectAccess(project_id=pid, user_id=user_id, granted_by=granted_by))


def can_access_project(db: Session, user: User, project_id: int) -> bool:
    if is_admin_user(user):
        return True
    entry = (
        db.query(ProjectAccess)
        .filter(ProjectAccess.user_id == user.id, ProjectAccess.project_id == project_id)
        .first()
    )
    return entry is not None


def require_project_access(db: Session, user: User, project_id: int) -> None:
    if not can_access_project(db, user, project_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this project",
        )


def get_accessible_projects(db: Session, user: User) -> list[Project]:
    all_projects = db.query(Project).order_by(Project.id.asc()).all()
    if is_admin_user(user):
        return all_projects
    allowed_ids = set(get_user_project_ids(db, user.id))
    return [p for p in all_projects if p.id in allowed_ids]


def user_to_out(db: Session, user: User, session_expires_at: Optional[datetime] = None) -> UserOut:
    role_name = user.role.name if user.role else "developer"
    is_super = bool(user.is_super_admin) or role_name == "admin"
    if is_super:
        project_ids = [p.id for p in db.query(Project.id).all()]
    else:
        project_ids = get_user_project_ids(db, user.id)

    return UserOut(
        id=user.id,
        firebase_uid=user.firebase_uid,
        name=user.name,
        email=user.email,
        role_id=user.role_id,
        role_name=role_name,
        is_super_admin=is_super,
        project_ids=project_ids,
        avatar_url=user.avatar_url,
        phone=user.phone,
        auth_provider=user.auth_provider,
        is_active=user.is_active,
        created_at=user.created_at,
        session_expires_at=session_expires_at,
    )


def project_to_out(db: Session, project: Project) -> ProjectOut:
    reqs = project.requirements or []
    tasks = project.tasks or []
    completed_tasks = sum(1 for t in tasks if t.status == "Completed")
    member_ids = [
        r.user_id for r in db.query(ProjectAccess).filter(ProjectAccess.project_id == project.id).all()
    ]
    return ProjectOut(
        id=project.id,
        name=project.name,
        subtitle=project.subtitle or "",
        description=project.description or "",
        icon=project.icon or "laptop",
        owner_id=project.owner_id,
        owner_name=project.owner.name if project.owner else "",
        status=project.status,
        progress=project.progress,
        requirements_count=len(reqs),
        tasks_count=len(tasks),
        completed_tasks_count=completed_tasks,
        member_user_ids=member_ids,
        created_at=project.created_at,
    )


def requirement_to_out(req: Requirement) -> RequirementOut:
    tasks = req.tasks or []
    completed = sum(1 for t in tasks if t.status == "Completed")
    return RequirementOut(
        id=req.id,
        project_id=req.project_id,
        project_name=req.project.name if req.project else "",
        title=req.title,
        description=req.description or "",
        business_purpose=req.business_purpose or "",
        type=req.type,
        priority=req.priority,
        status=req.status,
        acceptance_criteria=parse_acceptance_criteria(req.acceptance_criteria),
        created_by=req.created_by,
        creator_name=req.creator.name if req.creator else "",
        deadline=req.deadline,
        tasks_total=len(tasks),
        tasks_completed=completed,
        created_at=req.created_at,
    )


def subtask_to_out(st: Subtask) -> SubtaskOut:
    return SubtaskOut(
        id=st.id,
        task_id=st.task_id,
        title=st.title,
        is_completed=bool(st.is_completed),
        created_by=st.created_by,
        created_at=st.created_at,
    )


def task_to_out(db: Session, task: Task) -> TaskOut:
    deps = (
        db.query(Task)
        .join(TaskDependency, TaskDependency.depends_on_task_id == Task.id)
        .filter(TaskDependency.task_id == task.id)
        .all()
    )
    blocked_by = [
        {"id": d.id, "title": d.title, "status": d.status}
        for d in deps
        if d.status != "Completed"
    ]
    subtasks = (
        db.query(Subtask)
        .filter(Subtask.task_id == task.id)
        .order_by(Subtask.id.asc())
        .all()
    )
    subtasks_completed = sum(1 for st in subtasks if st.is_completed)

    return TaskOut(
        id=task.id,
        requirement_id=task.requirement_id,
        requirement_title=task.requirement.title if task.requirement else "",
        project_id=task.project_id,
        project_name=task.project.name if task.project else "",
        assignee_id=task.assignee_id,
        assignee_name=task.assignee.name if task.assignee else "",
        reviewer_id=task.reviewer_id,
        reviewer_name=task.reviewer.name if task.reviewer else "",
        title=task.title,
        description=task.description or "",
        type=task.type,
        priority=task.priority,
        status=task.status,
        estimated_hours=task.estimated_hours or 4,
        actual_hours=task.actual_hours or 0,
        git_branch=task.git_branch or "",
        pr_url=task.pr_url or "",
        commit_url=task.commit_url or "",
        technical_notes=task.technical_notes or "",
        deadline=task.deadline,
        blocked_by=blocked_by,
        subtasks=[subtask_to_out(st) for st in subtasks],
        subtasks_total=len(subtasks),
        subtasks_completed=subtasks_completed,
        created_at=task.created_at,
    )


def create_notification(db: Session, user_id: int, notif_type: str, title: str, message: str) -> Notification:
    notif = Notification(
        user_id=user_id,
        type=notif_type,
        title=title,
        message=message,
        is_read=False,
    )
    db.add(notif)
    return notif


def log_activity(
    db: Session,
    user_id: int,
    action: str,
    project_id: Optional[int] = None,
    metadata: Optional[dict[str, Any]] = None,
) -> ActivityLog:
    entry = ActivityLog(
        user_id=user_id,
        project_id=project_id,
        action=action,
        metadata_json=json.dumps(metadata or {}),
    )
    db.add(entry)
    return entry


def recalculate_requirement_and_project(db: Session, requirement_id: int) -> None:
    """Recompute requirement status & project progress from task completion + acceptance criteria."""
    req = db.query(Requirement).filter(Requirement.id == requirement_id).first()
    if not req:
        return

    tasks = db.query(Task).filter(Task.requirement_id == req.id).all()
    criteria = parse_acceptance_criteria(req.acceptance_criteria)
    criteria_done = all(c.done for c in criteria) if criteria else True

    if tasks:
        all_completed = all(t.status == "Completed" for t in tasks)
        any_in_review = any(t.status in ("Ready for Review", "In Review") for t in tasks)
        any_in_progress = any(t.status in ("In Progress", "Changes Requested", "Completed") for t in tasks)

        if all_completed and criteria_done:
            req.status = "Completed"
        elif any_in_review or (all_completed and not criteria_done):
            req.status = "In Review"
        elif any_in_progress:
            req.status = "In Progress"

    db.flush()

    project = db.query(Project).filter(Project.id == req.project_id).first()
    if not project:
        return

    project_tasks = db.query(Task).filter(Task.project_id == project.id).all()
    project_reqs = db.query(Requirement).filter(Requirement.project_id == project.id).all()

    if project_tasks:
        completed_count = sum(1 for t in project_tasks if t.status == "Completed")
        project.progress = round((completed_count / len(project_tasks)) * 100)
        if completed_count == len(project_tasks) and all(r.status == "Completed" for r in project_reqs):
            project.status = "completed"
        elif project.status == "completed":
            project.status = "active"
    elif project_reqs:
        completed_reqs = sum(1 for r in project_reqs if r.status == "Completed")
        project.progress = round((completed_reqs / len(project_reqs)) * 100)
    else:
        project.progress = 0

    db.flush()
