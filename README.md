# DevFlow — Software Development Requirement & Task Management Platform

Full-stack implementation of **DevFlow** following the specification in [Work Flow/DevFlow_README_Updated (1).md](Work%20Flow/DevFlow_README_Updated%20(1).md) and the Bangladeshi-inspired green UI.

## Project Structure

- `backend/` — Python **FastAPI** + SQLAlchemy + Pydantic + PyJWT
- `frontend/` — **React.js** (`.jsx`) + Vite + Tailwind CSS + React Router + Axios + Bilingual (`বাংলা | EN`) UI

## Features & Access Rules

- **Clean Initial Database:** Starts with no pre-seeded users or projects.
- **First-Login Super Admin:** When no Super Admin exists, the first login/setup screen creates the sole Super Admin account; no additional Admin accounts can be created afterward.
- **Admin Role & Project Access Control:** Super Admin creates/manages team users, decides user roles (`developer` / `reviewer`), and grants per-project access so users only see projects assigned to them.
- **Task & Sub-task Management:** Create, edit, and delete tasks, plus add, toggle, edit, and delete sub-tasks under every task.
- **30-Day Login Access:** JWT tokens stay valid for 30 days (`ACCESS_TOKEN_EXPIRE_MINUTES=43200`).
- **Fixed Dashboard Panel:** Top header and sidebar navigation stay fixed while pages switch inside the main content area.

## Running Locally

### 1. Backend (FastAPI)

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

API docs will be available at `http://127.0.0.1:8000/docs`.

### 2. Frontend (React + Vite + Tailwind CSS)

```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173`.
