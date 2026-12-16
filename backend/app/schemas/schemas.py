from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RoleOut(BaseModel):
    id: int
    name: str
    description: str = ""

    model_config = ConfigDict(from_attributes=True)


class UserBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: EmailStr


class UserCreate(UserBase):
    password: str = Field(..., min_length=4, max_length=128)
    role_name: str = "developer"
    phone: Optional[str] = None


class SuperAdminSetup(UserBase):
    password: str = Field(..., min_length=4, max_length=128)
    phone: Optional[str] = None


class AdminUserCreate(UserBase):
    password: str = Field(..., min_length=4, max_length=128)
    role_name: str = "developer"
    phone: Optional[str] = None
    project_ids: list[int] = []


class UserLogin(BaseModel):
    email: str
    password: str


class FirebaseAuthRequest(BaseModel):
    id_token: str
    name: Optional[str] = None
    role_name: Optional[str] = "developer"


class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    avatar_url: Optional[str] = None
    role_name: Optional[str] = None
    is_active: Optional[bool] = None
    project_ids: Optional[list[int]] = None


class UserOut(BaseModel):
    id: int
    firebase_uid: Optional[str] = None
    name: str
    email: str
    role_id: int
    role_name: str = "developer"
    is_super_admin: bool = False
    project_ids: list[int] = []
    avatar_url: Optional[str] = None
    phone: Optional[str] = None
    auth_provider: str = "local"
    is_active: bool = True
    created_at: Optional[datetime] = None
    session_expires_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_at: Optional[datetime] = None
    user: UserOut


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    subtitle: str = ""
    description: str = ""
    icon: str = "laptop"
    status: str = "active"
    member_user_ids: list[int] = []


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    subtitle: Optional[str] = None
    description: Optional[str] = None
    icon: Optional[str] = None
    status: Optional[str] = None
    member_user_ids: Optional[list[int]] = None


class ProjectOut(BaseModel):
    id: int
    name: str
    subtitle: str = ""
    description: str = ""
    icon: str = "laptop"
    owner_id: int
    owner_name: str = ""
    status: str
    progress: int
    requirements_count: int = 0
    tasks_count: int = 0
    completed_tasks_count: int = 0
    member_user_ids: list[int] = []
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class AcceptanceCriterion(BaseModel):
    text: str
    done: bool = False


class RequirementCreate(BaseModel):
    project_id: int
    title: str = Field(..., min_length=2, max_length=255)
    description: str = ""
    business_purpose: str = ""
    type: str = "Frontend"
    priority: str = "Medium"
    status: str = "Planned"
    acceptance_criteria: list[AcceptanceCriterion] = []
    deadline: Optional[str] = None


class RequirementUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    business_purpose: Optional[str] = None
    type: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    acceptance_criteria: Optional[list[AcceptanceCriterion]] = None
    deadline: Optional[str] = None


class RequirementOut(BaseModel):
    id: int
    project_id: int
    project_name: str = ""
    title: str
    description: str = ""
    business_purpose: str = ""
    type: str
    priority: str
    status: str
    acceptance_criteria: list[AcceptanceCriterion] = []
    created_by: int
    creator_name: str = ""
    deadline: Optional[str] = None
    tasks_total: int = 0
    tasks_completed: int = 0
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class SubtaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    is_completed: bool = False


class SubtaskUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    is_completed: Optional[bool] = None


class SubtaskOut(BaseModel):
    id: int
    task_id: int
    title: str
    is_completed: bool = False
    created_by: Optional[int] = None
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class TaskCreate(BaseModel):
    requirement_id: int
    project_id: Optional[int] = None
    assignee_id: Optional[int] = None
    reviewer_id: Optional[int] = None
    title: str = Field(..., min_length=2, max_length=255)
    description: str = ""
    type: str = "Backend"
    priority: str = "Medium"
    status: str = "Todo"
    estimated_hours: int = 4
    deadline: Optional[str] = None
    depends_on_task_ids: list[int] = []


class TaskUpdate(BaseModel):
    assignee_id: Optional[int] = None
    reviewer_id: Optional[int] = None
    title: Optional[str] = None
    description: Optional[str] = None
    type: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    estimated_hours: Optional[int] = None
    actual_hours: Optional[int] = None
    git_branch: Optional[str] = None
    pr_url: Optional[str] = None
    commit_url: Optional[str] = None
    technical_notes: Optional[str] = None
    deadline: Optional[str] = None


class TaskOut(BaseModel):
    id: int
    requirement_id: int
    requirement_title: str = ""
    project_id: int
    project_name: str = ""
    assignee_id: Optional[int] = None
    assignee_name: str = ""
    reviewer_id: Optional[int] = None
    reviewer_name: str = ""
    title: str
    description: str = ""
    type: str
    priority: str
    status: str
    estimated_hours: int = 4
    actual_hours: int = 0
    git_branch: str = ""
    pr_url: str = ""
    commit_url: str = ""
    technical_notes: str = ""
    deadline: Optional[str] = None
    blocked_by: list[dict[str, Any]] = []
    subtasks: list[SubtaskOut] = []
    subtasks_total: int = 0
    subtasks_completed: int = 0
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class ReviewCreate(BaseModel):
    task_id: int
    status: str = Field(..., pattern="^(approved|changes_requested)$")
    comment: str = ""


class ReviewOut(BaseModel):
    id: int
    task_id: int
    reviewer_id: int
    reviewer_name: str = ""
    status: str
    comment: str = ""
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class CommentCreate(BaseModel):
    task_id: Optional[int] = None
    requirement_id: Optional[int] = None
    body: str = Field(..., min_length=1)


class CommentOut(BaseModel):
    id: int
    user_id: int
    author_name: str = ""
    author_role: str = ""
    task_id: Optional[int] = None
    requirement_id: Optional[int] = None
    body: str
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class NotificationOut(BaseModel):
    id: int
    user_id: int
    type: str
    title: str = ""
    message: str
    is_read: bool
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class ActivityOut(BaseModel):
    id: int
    user_id: int
    user_name: str = ""
    project_id: Optional[int] = None
    project_name: str = ""
    action: str
    metadata: dict[str, Any] = {}
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
