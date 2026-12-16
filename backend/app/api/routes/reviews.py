from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_reviewer_or_admin
from app.models.entities import Review, Task, User
from app.schemas.schemas import ReviewCreate, ReviewOut
from app.services.workflow import (
    create_notification,
    log_activity,
    recalculate_requirement_and_project,
    require_project_access,
)

router = APIRouter(prefix="/reviews", tags=["Reviews"])


@router.get("/task/{task_id}", response_model=list[ReviewOut])
def list_task_reviews(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    require_project_access(db, current_user, task.project_id)

    reviews = db.query(Review).filter(Review.task_id == task_id).order_by(Review.id.desc()).all()
    return [
        ReviewOut(
            id=r.id,
            task_id=r.task_id,
            reviewer_id=r.reviewer_id,
            reviewer_name=r.reviewer.name if r.reviewer else "",
            status=r.status,
            comment=r.comment or "",
            created_at=r.created_at,
        )
        for r in reviews
    ]


@router.post("", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def submit_review(
    payload: ReviewCreate,
    db: Session = Depends(get_db),
    reviewer: User = Depends(require_reviewer_or_admin),
):
    task = db.query(Task).filter(Task.id == payload.task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    require_project_access(db, reviewer, task.project_id)

    review = Review(
        task_id=task.id,
        reviewer_id=reviewer.id,
        status=payload.status,
        comment=payload.comment.strip(),
    )
    db.add(review)

    if payload.status == "approved":
        task.status = "Completed"
        action_text = f'{reviewer.name} approved "{task.title}"'
        notif_title = "টাস্ক অনুমোদিত হয়েছে"
        notif_msg = f'"{task.title}" রিভিউতে অনুমোদিত এবং সম্পন্ন হয়েছে।'
        notif_type = "success"
    else:
        task.status = "Changes Requested"
        action_text = f'{reviewer.name} requested changes on "{task.title}"'
        notif_title = "পরিবর্তনের অনুরোধ"
        notif_msg = f'"{task.title}" টাস্কে পরিবর্তন প্রয়োজন: {payload.comment.strip() or "Check review notes."}'
        notif_type = "alert"

    if task.assignee_id:
        create_notification(
            db,
            user_id=task.assignee_id,
            notif_type=notif_type,
            title=notif_title,
            message=notif_msg,
        )

    log_activity(db, user_id=reviewer.id, project_id=task.project_id, action=action_text)
    recalculate_requirement_and_project(db, task.requirement_id)
    db.commit()
    db.refresh(review)

    return ReviewOut(
        id=review.id,
        task_id=review.task_id,
        reviewer_id=review.reviewer_id,
        reviewer_name=reviewer.name,
        status=review.status,
        comment=review.comment or "",
        created_at=review.created_at,
    )
