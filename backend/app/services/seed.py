from sqlalchemy.orm import Session

from app.models.entities import Role


def seed_database(db: Session) -> None:
    """Populate only base roles on first startup. No pre-seeded users or projects."""
    if db.query(Role).count() == 0:
        roles = [
            Role(name="admin", description="Super Admin with full project, user, role, and access controls"),
            Role(name="developer", description="Software Developer working on assigned project tasks"),
            Role(name="reviewer", description="Team Lead / Code Reviewer who approves or requests changes"),
        ]
        db.add_all(roles)
        db.commit()
