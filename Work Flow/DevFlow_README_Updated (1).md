# DevFlow — Software Development Requirement & Task Management Platform

DevFlow is a full-stack project management platform designed specifically for software development teams.

It allows a **Project Owner / Client / Manager** to define software requirements, break them into frontend and backend tasks, assign work to developers, track progress, review completed work, and mark requirements as completed.

The platform is designed around a complete software-development workflow:

```text
Project
  ↓
Requirement
  ↓
Frontend / Backend / Database / Testing / DevOps Tasks
  ↓
Developer Assignment
  ↓
Implementation
  ↓
Code / PR / Deployment
  ↓
Review
  ↓
Approval or Changes Requested
  ↓
Task Completed
  ↓
Requirement Completed
```

---

# 1. Technology Stack

## Frontend

- React.js
- Vite
- React Router
- Material UI or Tailwind CSS
- Axios
- React Hook Form
- Zod
- TanStack Query

## Authentication

**Firebase Authentication**

Supported providers:

- Email / Password
- Google Sign-In
- Password Reset
- Email Verification
- Firebase ID Token

Firebase handles the user's authentication identity, while the FastAPI backend stores application-specific user/profile/role data.

## Backend

**Python + FastAPI**

Recommended packages:

- FastAPI
- SQLAlchemy
- Pydantic
- Pydantic Settings
- Alembic
- Firebase Admin SDK
- PyJWT or Firebase token verification
- PostgreSQL driver
- Pytest

## Database

- PostgreSQL

Possible providers:

- Neon
- Supabase
- PostgreSQL server

## Personal Project Data

The application can also support a **JSON-based personal-project mode** for lightweight/local projects.

Example:

```text
data/
├── projects.json
├── requirements.json
├── tasks.json
├── users.json
└── activity.json
```

JSON is useful for:

- Personal development
- Demo mode
- Local prototyping
- Offline mock data
- Frontend development before backend completion

For production multi-user data, PostgreSQL should be used instead of JSON files.

---

# 2. Firebase Authentication System

DevFlow uses Firebase Authentication as the identity provider.

## Authentication Flow

```text
User
 ↓
React Frontend
 ↓
Firebase Authentication
 ↓
Firebase ID Token
 ↓
FastAPI API
 ↓
Verify Firebase ID Token
 ↓
Find/Create User in PostgreSQL
 ↓
Check Role & Permissions
 ↓
Return Protected Data
```

## Login

The frontend authenticates the user through Firebase.

After successful login:

```text
Firebase
   ↓
Firebase User
   ↓
ID Token
   ↓
FastAPI Authorization Header
   ↓
Backend verifies token
```

Example request:

```http
Authorization: Bearer <firebase_id_token>
```

## Firebase User Data

Firebase is responsible for:

- User identity
- Email/password authentication
- Google authentication
- Password reset
- Email verification
- Authentication session

The application's database stores:

- User profile
- Role
- Project membership
- Permissions
- Developer information
- Activity history

### Recommended Firebase User → Database Mapping

```text
Firebase UID
     │
     ▼
users.firebase_uid
     │
     ├── role
     ├── projects
     ├── tasks
     ├── comments
     └── notifications
```

`firebase_uid` must be unique.

---

# 3. User Roles

## Admin / Project Owner

Can:

- Create projects
- Add requirements
- Create tasks
- Assign developers
- Manage team members
- Review completed tasks
- Approve/reject tasks
- View project progress
- Manage project settings

## Developer

Can:

- View assigned projects
- View assigned requirements
- View assigned tasks
- Update task status
- Add implementation notes
- Add GitHub/PR links
- Add screenshots/files
- Submit task for review

## Reviewer / Team Lead

Can:

- Review submitted tasks
- Approve tasks
- Request changes
- Add review comments
- View development progress

---

# 4. Requirement Management

Each requirement should contain:

- Requirement title
- Description
- Business purpose
- Acceptance criteria
- Priority
- Status
- Start date
- Deadline
- Created by
- Assigned developers
- Related tasks
- Attachments
- Comments
- Activity history

### Requirement Status

```text
Draft
 ↓
Planned
 ↓
In Progress
 ↓
In Review
 ↓
Completed
```

Optional:

```text
Blocked
Cancelled
On Hold
```

---

# 5. Task Management

Every requirement can be divided into multiple development tasks.

Example:

### Requirement: User Login System

```text
[Backend] Create User model
[Backend] Create registration API
[Backend] Create login API
[Backend] Implement Firebase token verification
[Backend] Implement authorization
[Frontend] Create login page
[Frontend] Create registration page
[Frontend] Connect authentication
[Frontend] Create protected routes
[Database] Create users table
[Testing] Write authentication tests
[DevOps] Configure production environment
```

---

# 6. Task Types

- Frontend
- Backend
- Database
- API
- Authentication
- Security
- Testing
- UI/UX
- DevOps
- Deployment
- Documentation
- Bug Fix
- Performance
- Refactoring
- Code Review

---

# 7. Task Information

Every task should support:

- Task title
- Description
- Task type
- Requirement
- Project
- Assigned developer
- Reviewer
- Priority
- Status
- Estimated hours
- Actual hours
- Start date
- Due date
- Acceptance criteria
- Technical notes
- Git branch
- Pull request URL
- Commit URL
- Attachments
- Comments
- Review comments
- Activity history

---

# 8. Task Status

```text
Todo
 ↓
In Progress
 ↓
Ready for Review
 ↓
In Review
 ↓
Completed
```

If rejected:

```text
In Review
 ↓
Changes Requested
 ↓
In Progress
```

Optional states:

- Blocked
- On Hold
- Cancelled

---

# 9. Frontend Development Requirements

Frontend tasks may include:

- Page creation
- Components
- Forms
- Tables
- Modals
- Responsive design
- Navigation
- Loading states
- Empty states
- Error states
- React hooks
- State management
- Routing
- Form validation
- Firebase authentication
- Protected routes
- API integration

---

# 10. Backend Development Requirements — FastAPI

The production backend should use FastAPI.

Recommended architecture:

```text
backend/
├── app/
│   ├── api/
│   │   └── routes/
│   │       ├── auth.py
│   │       ├── users.py
│   │       ├── projects.py
│   │       ├── requirements.py
│   │       ├── tasks.py
│   │       ├── comments.py
│   │       ├── reviews.py
│   │       └── notifications.py
│   ├── core/
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── firebase.py
│   │   └── security.py
│   ├── models/
│   ├── schemas/
│   ├── services/
│   ├── repositories/
│   ├── middleware/
│   └── main.py
├── tests/
├── alembic/
├── .env
└── requirements.txt
```

## FastAPI Responsibilities

FastAPI should handle:

- Business logic
- Database operations
- Authorization
- Project management
- Requirement management
- Task management
- Reviews
- Comments
- Notifications
- File metadata
- Activity logs
- API validation
- Permission checks

Firebase should handle authentication identity.

---

# 11. Firebase + FastAPI Security

The backend must not trust a Firebase UID sent directly by the frontend.

Instead:

```text
Frontend
   ↓
Firebase ID Token
   ↓
FastAPI Authorization Header
   ↓
Firebase Admin SDK verifies token
   ↓
Decoded Firebase UID
   ↓
Find user in PostgreSQL
   ↓
Check role/permission
   ↓
Allow API request
```

Every protected API endpoint should verify the authenticated Firebase identity.

---

# 12. JSON Personal Project Mode

For a personal/local project, a lightweight JSON data layer can be used.

Example:

```text
personal-project/
├── data/
│   ├── users.json
│   ├── projects.json
│   ├── requirements.json
│   ├── tasks.json
│   ├── comments.json
│   └── activity.json
└── README.md
```

Example `projects.json`:

```json
[
  {
    "id": 1,
    "name": "E-Commerce Platform",
    "description": "Modern e-commerce application",
    "status": "active",
    "progress": 72
  }
]
```

Example `tasks.json`:

```json
[
  {
    "id": 101,
    "requirement_id": 10,
    "title": "Implement JWT authentication",
    "type": "backend",
    "priority": "high",
    "status": "in_progress",
    "assignee_id": 5
  }
]
```

### Important

JSON mode is recommended for personal projects, prototypes and mock data.

For production use with multiple users, PostgreSQL is the correct persistent data store.

---

# 13. ER Diagram

The ER diagram defines the main relational database structure of DevFlow.

## Main Entities

```text
users
roles
projects
requirements
tasks
comments
reviews
notifications
activity_logs
attachments
task_dependencies
```

### Entity Relationships

```text
Role
  ↓
Users
  ↓
Projects
  ↓
Requirements
  ↓
Tasks
  ├── Reviews
  ├── Comments
  ├── Attachments
  └── Dependencies

Users
  ├── Comments
  ├── Notifications
  └── Activity Logs
```

## ER Diagram File

The generated diagram is available as:

- `DevFlow_ER_Diagram.jpg`
- `DevFlow_ER_Diagram.pdf`

The diagram should be kept with the project documentation and updated whenever the database design changes.

### Download

[Download ER Diagram JPG](DevFlow_ER_Diagram.jpg)

[Download ER Diagram PDF](DevFlow_ER_Diagram.pdf)

---

# 14. Database Entities

## users

```text
id
firebase_uid
name
email
role_id
created_at
updated_at
```

## roles

```text
id
name
description
```

## projects

```text
id
name
description
owner_id
status
created_at
updated_at
```

## requirements

```text
id
project_id
title
description
priority
status
created_by
deadline
created_at
updated_at
```

## tasks

```text
id
requirement_id
assignee_id
reviewer_id
title
description
type
priority
status
deadline
created_at
updated_at
```

## comments

```text
id
user_id
task_id
requirement_id
body
created_at
updated_at
```

## reviews

```text
id
task_id
reviewer_id
status
comment
created_at
```

## notifications

```text
id
user_id
type
message
is_read
created_at
```

## activity_logs

```text
id
user_id
project_id
action
metadata
created_at
```

## attachments

```text
id
uploaded_by
task_id
requirement_id
file_url
file_name
created_at
```

## task_dependencies

```text
id
task_id
depends_on_task_id
```

---

# 15. Completion System

A requirement should not automatically become completed just because one task is completed.

Recommended rule:

```text
All required tasks completed
        +
Acceptance criteria satisfied
        +
Reviewer approval
        =
Requirement Completed
```

The project percentage should then update automatically.

---

# 16. Git Integration

Each task can connect to GitHub.

Example:

```text
Repository:
github.com/company/project

Branch:
feature/user-login

Commit:
a82f92d

Pull Request:
#124

Deployment:
https://staging.example.com
```

---

# 17. Dashboard

The dashboard should show:

```text
Total Projects        5
My Tasks              12
Completed Tasks       28
Pending Review         7
```

Project progress:

```text
Frontend        85%
Backend         78%
Database        70%
Testing         60%
```

---

# 18. Notifications

Users should receive notifications for:

- New task assignment
- Requirement assignment
- Deadline approaching
- Task submitted for review
- Task approved
- Task rejected
- New comment
- Mention
- Requirement completed
- Project update

---

# 19. Comments

Requirements and tasks should support:

- Comments
- Replies
- Mentions
- Attachments
- Timestamp
- Edited status

---

# 20. Activity Log

Example:

```text
10:32 AM — Shuvo started "Create Login API"
11:15 AM — Shuvo updated task status to In Progress
02:20 PM — Shuvo submitted task for review
02:45 PM — Admin requested changes
03:10 PM — Shuvo submitted updated implementation
03:30 PM — Reviewer approved the task
```

---

# 21. Task Dependencies

Example:

```text
Database Design
      ↓
User Model
      ↓
Authentication API
      ↓
Frontend Login
      ↓
Authentication Testing
```

A task can display:

> Blocked because "Authentication API" is not completed.

---

# 22. Acceptance Criteria

Example:

```text
Requirement:
User Registration

[ ] User can register with valid information
[ ] Duplicate email is rejected
[ ] Firebase authentication is successful
[ ] User profile is created in PostgreSQL
[ ] Validation errors are returned
[ ] Registration flow is tested
```

---

# 23. Testing Requirements

## Backend

- Unit tests
- API tests
- Authentication tests
- Authorization tests
- Database tests
- Validation tests

## Frontend

- Component tests
- Form tests
- API integration tests
- Firebase authentication tests
- Protected-route tests
- E2E tests

## Quality

- Linting
- Formatting
- Type checking
- Production build verification

---

# 24. DevOps Requirements

- Environment configuration
- Docker
- CI/CD
- GitHub Actions
- Database deployment
- Backend deployment
- Frontend deployment
- Domain configuration
- HTTPS
- Monitoring
- Logging
- Backup

---

# 25. Security Requirements

The application should include:

- Firebase Authentication
- Firebase ID token verification
- Role-Based Access Control
- Input validation
- SQL injection protection
- XSS protection
- CORS configuration
- Rate limiting
- Secure file uploads
- Environment variables
- Audit logging
- Permission checks on protected resources

Never place Firebase Admin credentials or database passwords in frontend code.

---

# 26. Main Pages

```text
Authentication
├── Login
├── Register
├── Google Login
├── Email Verification
└── Forgot Password

Dashboard
├── Overview
├── My Tasks
├── My Requirements
└── Activity

Projects
├── Project List
├── Create Project
├── Project Details
├── Requirements
├── Tasks
├── Team
└── Activity

Requirements
├── Requirement List
├── Requirement Details
├── Create Requirement
└── Requirement Timeline

Tasks
├── Task Board
├── Task List
├── Task Details
└── Review

Team
├── Members
├── Roles
└── Permissions

Notifications

Settings
├── Profile
├── Security
├── Project Settings
└── System Settings
```

---

# 27. MVP

First release:

1. Firebase Authentication
2. User roles
3. Project creation
4. Requirement creation
5. Task creation
6. Task assignment
7. Task status management
8. Developer dashboard
9. Requirement progress
10. Task review
11. Comments
12. Notifications
13. Activity log
14. FastAPI backend
15. PostgreSQL database
16. JSON personal-project mode
17. ER diagram documentation

Future versions:

- GitHub integration
- CI/CD integration
- Automated testing results
- Deployment tracking
- Time tracking
- Analytics
- AI requirement breakdown

---

# 28. AI Requirement Breakdown

Future AI functionality can convert a requirement into a complete development plan.

Input:

```text
I need a student login system with email/password and Google login.
```

AI output:

```text
Frontend:
1. Login page
2. Registration page
3. Google login button
4. Auth state management
5. Protected routes

Backend:
1. User profile model
2. Firebase authentication verification
3. User synchronization API
4. Authorization
5. Refresh/session handling

Database:
1. Users table
2. Role relationship

Testing:
1. Registration tests
2. Login tests
3. Protected route tests

DevOps:
1. Environment variables
2. Firebase production configuration
```

---

# 29. Definition of Done

A task is **Done** only when:

- Code is implemented
- Code follows project standards
- Tests pass
- No critical errors exist
- PR is submitted
- Review is completed
- Acceptance criteria are satisfied
- Documentation is updated where necessary

---

# 30. Final Product Vision

DevFlow combines:

```text
Project Management
        +
Software Requirements
        +
Frontend & Backend Tasks
        +
Developer Assignment
        +
Code Review
        +
Team Communication
        +
Firebase Authentication
        +
FastAPI Backend
        +
PostgreSQL
        +
JSON Personal Project Mode
        +
Development Progress Tracking
```

The central principle is:

> **Every software requirement should be traceable from requirement → task → developer → code → review → completion.**

This makes DevFlow a dedicated software-development workflow platform rather than a generic task-management application.

# 31. Frontend UI Design Reference

The following image is the **official visual reference** for the DevFlow frontend.

> **Important:** The implementation should follow this visual direction rather than introducing a generic SaaS dashboard design.

![DevFlow Frontend Design Reference](DevFlow_UI_Design_Reference.webp)

## 31.1 Design Direction

The frontend should be:

- Simple
- Clean
- Lightweight
- Mobile-friendly
- Bangladeshi-inspired
- Bengali + English friendly
- Easy for a normal developer/user to understand
- Suitable for desktop and mobile
- Minimal rather than overly complex

The design should feel like a practical Bangladeshi software-development application, not a highly complicated enterprise dashboard.

## 31.2 Color Direction

Use a restrained green-based palette inspired by Bangladesh:

- Primary: Bangladesh-style green
- Background: Very light green / off-white
- Cards: White
- Success: Green
- Warning/Pending: Orange
- Error: Red
- Information: Blue
- Text: Dark charcoal
- Borders: Soft light gray/green

Do not use many bright colors at the same time.

## 31.3 Bangladeshi Visual Identity

Use subtle Bangladesh-inspired elements where appropriate:

- Green visual identity
- Red accent used sparingly
- Bangladesh flag-inspired details
- National monument / Shaheed Minar-style illustration
- Green landscape
- Trees and simple nature elements
- Localized Bengali copy

These elements should remain subtle and professional.

Do **not** make the application look like a government website or a tourism website. It is a software-development product with a Bangladeshi visual identity.

## 31.4 Typography

The UI should support both Bengali and English.

Recommended approach:

- Bengali: **Noto Sans Bengali**
- English: **Inter** or **Noto Sans**
- Clear font weights
- Large readable page headings
- Medium-weight section headings
- Normal-weight body text

Avoid decorative fonts.

## 31.5 Layout

Use:

- Rounded cards
- Small shadows
- Clear spacing
- Simple icons
- Green top bars/headers
- Simple sidebar on desktop
- Bottom navigation or compact navigation on mobile
- Large touch-friendly buttons
- Responsive forms

Avoid:

- Excessive gradients
- Glassmorphism
- Heavy animations
- Extremely dense tables
- Too many dashboard widgets
- Unnecessary 3D effects

## 31.6 Main Screens to Follow

The reference design establishes the visual language for these screens:

1. Splash / Welcome
2. Login
3. Registration
4. Dashboard
5. New Requirement
6. Project Details
7. My Tasks
8. Notifications
9. Profile
10. Settings

## 31.7 Login / Registration

Use a simple form with:

- DevFlow logo
- Bengali heading
- Email
- Password
- Remember me
- Forgot password
- Green primary button
- Google login
- Optional mobile login
- Registration/login navigation

The authentication implementation remains **Firebase Authentication** as defined earlier in this README.

## 31.8 Dashboard

The dashboard should prioritize useful information instead of visual complexity.

Recommended sections:

```text
Welcome
   ↓
Project / Task Summary
   ↓
My Projects
   ↓
My Tasks
   ↓
Recent Notifications
```

Example cards:

```text
মোট প্রজেক্ট       সম্পন্ন টাস্ক       বাকি টাস্ক
     3                  12                 5
```

## 31.9 New Requirement

Keep requirement submission simple:

```text
Project
Requirement Type
Description
Priority
Deadline (optional)
Additional Information
Submit
```

Requirement types should include:

- Frontend
- Backend
- Database
- API
- Authentication
- Testing
- DevOps
- UI/UX
- Bug Fix

## 31.10 My Tasks

Tasks should be easy to scan.

Use:

```text
সব
চলমান
সম্পন্ন
```

Each task should show:

- Task name
- Project
- Type
- Deadline
- Status
- Priority

Example:

```text
API তৈরি করুন (FastAPI)
Courier & Logistics App
চলমান
```

## 31.11 Notifications

Notifications should be simple list items.

Examples:

```text
নতুন টাস্ক এসেছে
আপনার একটি নতুন task assign করা হয়েছে

বিল্ড সম্পন্ন হয়েছে
Education Management System

প্রজেক্ট আপডেট
Courier & Logistics App
```

Use small status icons and timestamps.

## 31.12 Profile

Profile should remain simple:

```text
Profile Photo
Name
Email
Role

আমার প্রোফাইল এডিট করুন
সেটিংস
নিরাপত্তা ও গোপনীয়তা
সাহায্য ও সাপোর্ট
অ্যাপ সম্পর্কে
লগআউট
```

## 31.13 Responsive Requirement

The same visual language must work across:

```text
Mobile
Tablet
Desktop
```

On mobile:

- Collapse the sidebar
- Use a compact header
- Keep cards full-width
- Avoid horizontal scrolling where possible
- Use large touch targets
- Keep Bengali text readable

## 31.14 Frontend Implementation Rule

When implementing the frontend, use the uploaded reference image as the visual source of truth for:

- Overall layout
- Green color direction
- Card style
- Button style
- Navigation style
- Typography hierarchy
- Spacing
- Bengali/English balance
- Bangladesh-inspired visual elements

Functional requirements in this README remain the source of truth for **what the application does**, while this design reference is the source of truth for **how the application should look**.
