import asyncio
import os
import tempfile
import httpx
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base, get_db
from app.main import app
from app.services.seed import seed_database


class SyncASGIClient:
    """Synchronous wrapper around httpx.AsyncClient + ASGITransport for FastAPI tests."""

    def __init__(self, asgi_app):
        self.app = asgi_app

    def request(self, method: str, url: str, **kwargs):
        async def _call():
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=self.app),
                base_url="http://test",
            ) as client:
                return await client.request(method, url, **kwargs)

        return asyncio.run(_call())

    def get(self, url: str, **kwargs):
        return self.request("GET", url, **kwargs)

    def post(self, url: str, **kwargs):
        return self.request("POST", url, **kwargs)

    def patch(self, url: str, **kwargs):
        return self.request("PATCH", url, **kwargs)

    def delete(self, url: str, **kwargs):
        return self.request("DELETE", url, **kwargs)


@pytest.fixture()
def client():
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    seed_database(db)
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    yield SyncASGIClient(app)

    app.dependency_overrides.clear()
    engine.dispose()
    if os.path.exists(db_path):
        os.remove(db_path)


def test_health(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "healthy"


def test_auth_and_role_guards(client):
    reg = client.post(
        "/api/auth/register",
        json={"name": "Kamal", "email": "kamal@devflow.bd", "password": "secret123", "role_name": "developer"},
    )
    assert reg.status_code == 201
    dev_token = reg.json()["access_token"]

    res_admin_dash = client.get("/api/dashboard/admin", headers={"Authorization": f"Bearer {dev_token}"})
    assert res_admin_dash.status_code == 403

    res_create_proj = client.post(
        "/api/projects",
        json={"name": "Blocked Project", "subtitle": "Test"},
        headers={"Authorization": f"Bearer {dev_token}"},
    )
    assert res_create_proj.status_code == 403

    admin_login = client.post("/api/auth/demo/admin")
    assert admin_login.status_code == 200
    admin_token = admin_login.json()["access_token"]

    res_ok = client.get("/api/dashboard/admin", headers={"Authorization": f"Bearer {admin_token}"})
    assert res_ok.status_code == 200
    assert res_ok.json()["stats"]["total_projects"] >= 3


def test_full_requirement_task_review_completion_flow(client):
    admin_token = client.post("/api/auth/demo/admin").json()["access_token"]
    dev_login = client.post("/api/auth/demo/developer").json()
    dev_token = dev_login["access_token"]
    dev_id = dev_login["user"]["id"]

    proj_res = client.post(
        "/api/projects",
        json={"name": "Smart Gov Portal", "subtitle": "ডিজিটাল সেবা", "description": "Citizen portal"},
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert proj_res.status_code == 201
    project_id = proj_res.json()["id"]

    req_res = client.post(
        "/api/requirements",
        json={
            "project_id": project_id,
            "title": "NID Verification API",
            "description": "Verify citizen NID via gateway",
            "type": "Backend",
            "priority": "High",
            "acceptance_criteria": [{"text": "Returns verified status", "done": True}],
        },
        headers={"Authorization": f"Bearer {dev_token}"},
    )
    assert req_res.status_code == 201
    req_id = req_res.json()["id"]

    task_res = client.post(
        "/api/tasks",
        json={
            "requirement_id": req_id,
            "project_id": project_id,
            "assignee_id": dev_id,
            "title": "Implement FastAPI NID route",
            "type": "Backend",
            "priority": "High",
        },
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert task_res.status_code == 201
    task_id = task_res.json()["id"]

    upd_res = client.patch(
        f"/api/tasks/{task_id}",
        json={"status": "Ready for Review", "git_branch": "feature/nid-api", "pr_url": "https://github.com/org/repo/pull/9"},
        headers={"Authorization": f"Bearer {dev_token}"},
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["status"] == "Ready for Review"

    rev_res = client.post(
        "/api/reviews",
        json={"task_id": task_id, "status": "approved", "comment": "Looks great!"},
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert rev_res.status_code == 201

    req_check = client.get(f"/api/requirements/{req_id}", headers={"Authorization": f"Bearer {dev_token}"})
    assert req_check.json()["status"] == "Completed"

    proj_check = client.get(f"/api/projects/{project_id}", headers={"Authorization": f"Bearer {dev_token}"})
    assert proj_check.json()["progress"] == 100
    assert proj_check.json()["status"] == "completed"
