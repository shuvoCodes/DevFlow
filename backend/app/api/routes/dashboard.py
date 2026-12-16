import json
from collections import defaultdict

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_admin
from app.models.entities import ActivityLog, Notification, Project, Requirement, Task, User
from app.schemas.schemas import ActivityOut
from app.services.workflow import (
    get_accessible_projects,
    is_admin_user,
    project_to_out,
    requirement_to_out,
    task_to_out,
)

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/user")
def get_user_dashboard(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    accessible_projects = get_accessible_projects(db, current_user)
    accessible_ids = [p.id for p in accessible_projects]

    if not accessible_ids:
        my_tasks = []
    elif is_admin_user(current_user):
        my_tasks = (
            db.query(Task)
            .filter(Task.project_id.in_(accessible_ids))
            .order_by(Task.id.desc())
            .all()
        )
    else:
        my_tasks = (
            db.query(Task)
            .filter(Task.project_id.in_(accessible_ids), Task.assignee_id == current_user.id)
            .order_by(Task.id.desc())
            .all()
        )

    completed_count = sum(1 for t in my_tasks if t.status == "Completed")
    pending_count = sum(1 for t in my_tasks if t.status != "Completed")
    unread_notifications = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.is_read == False)  # noqa: E712
        .count()
    )

    return {
        "stats": {
            "total_projects": len(accessible_projects),
            "completed_tasks": completed_count,
            "pending_tasks": pending_count,
            "unread_notifications": unread_notifications,
        },
        "projects": [project_to_out(db, p) for p in accessible_projects],
        "tasks": [task_to_out(db, t) for t in my_tasks],
    }


@router.get("/admin")
def get_admin_dashboard(db: Session = Depends(get_db), admin_user: User = Depends(require_admin)):
    projects = db.query(Project).order_by(Project.id.asc()).all()
    requirements = db.query(Requirement).order_by(Requirement.id.desc()).all()
    tasks = db.query(Task).order_by(Task.id.desc()).all()
    users = db.query(User).order_by(User.id.asc()).all()
    activities = db.query(ActivityLog).order_by(ActivityLog.id.desc()).limit(20).all()

    completed_tasks = sum(1 for t in tasks if t.status == "Completed")
    pending_reviews = [t for t in tasks if t.status in ("Ready for Review", "In Review")]

    category_buckets: dict[str, list[Task]] = defaultdict(list)
    for t in tasks:
        cat = t.type
        if cat in ("UI/UX", "Frontend"):
            category_buckets["Frontend"].append(t)
        elif cat in ("Backend", "API", "Authentication", "Security"):
            category_buckets["Backend"].append(t)
        elif cat == "Database":
            category_buckets["Database"].append(t)
        elif cat == "Testing":
            category_buckets["Testing"].append(t)
        else:
            category_buckets["Other"].append(t)

    category_progress = {}
    for cat in ("Frontend", "Backend", "Database", "Testing"):
        bucket = category_buckets.get(cat, [])
        if bucket:
            done = sum(1 for t in bucket if t.status == "Completed")
            category_progress[cat] = round((done / len(bucket)) * 100)
        else:
            category_progress[cat] = 0

    return {
        "stats": {
            "total_projects": len(projects),
            "total_requirements": len(requirements),
            "total_tasks": len(tasks),
            "completed_tasks": completed_tasks,
            "pending_reviews": len(pending_reviews),
            "team_members": len(users),
        },
        "category_progress": category_progress,
        "projects": [project_to_out(db, p) for p in projects],
        "requirements": [requirement_to_out(r) for r in requirements],
        "review_queue": [task_to_out(db, t) for t in pending_reviews],
        "activities": [
            ActivityOut(
                id=a.id,
                user_id=a.user_id,
                user_name=a.user.name if a.user else "",
                project_id=a.project_id,
                project_name=a.project.name if a.project else "",
                action=a.action,
                metadata=json.loads(a.metadata_json or "{}"),
                created_at=a.created_at,
            )
            for a in activities
        ],
    }


@router.get("/activity", response_model=list[ActivityOut])
def get_activity_log(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    query = db.query(ActivityLog)
    if not is_admin_user(current_user):
        accessible_ids = [p.id for p in get_accessible_projects(db, current_user)]
        if accessible_ids:
            query = query.filter((ActivityLog.project_id == None) | (ActivityLog.project_id.in_(accessible_ids)))  # noqa: E711
        else:
            query = query.filter(ActivityLog.project_id == None)  # noqa: E711

    activities = query.order_by(ActivityLog.id.desc()).limit(30).all()
    return [
        ActivityOut(
            id=a.id,
            user_id=a.user_id,
            user_name=a.user.name if a.user else "",
            project_id=a.project_id,
            project_name=a.project.name if a.project else "",
            action=a.action,
            metadata=json.loads(a.metadata_json or "{}"),
            created_at=a.created_at,
        )
        for a in activities
    ]


@router.get("/personal-json")
def export_personal_json(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """JSON export of the user's accessible projects, requirements, tasks, and activity."""
    accessible_projects = get_accessible_projects(db, current_user)
    accessible_ids = [p.id for p in accessible_projects]

    requirements = (
        db.query(Requirement).filter(Requirement.project_id.in_(accessible_ids)).all()
        if accessible_ids
        else []
    )
    tasks = (
        db.query(Task).filter(Task.project_id.in_(accessible_ids)).all()
        if accessible_ids
        else []
    )
    activities = db.query(ActivityLog).order_by(ActivityLog.id.desc()).limit(50).all()
    if not is_admin_user(current_user):
        allowed = set(accessible_ids)
        activities = [a for a in activities if a.project_id is None or a.project_id in allowed]

    return {
        "mode": "json_personal_project",
        "projects": [project_to_out(db, p).model_dump() for p in accessible_projects],
        "requirements": [requirement_to_out(r).model_dump() for r in requirements],
        "tasks": [task_to_out(db, t).model_dump() for t in tasks],
        "activity": [
            {
                "id": a.id,
                "user_id": a.user_id,
                "project_id": a.project_id,
                "action": a.action,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in activities
        ],
    }
