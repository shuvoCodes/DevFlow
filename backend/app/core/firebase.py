import os
from typing import Any, Optional

from app.core.config import get_settings

_firebase_initialized = False


def init_firebase() -> bool:
    """Initialize Firebase Admin SDK if credentials are provided."""
    global _firebase_initialized
    if _firebase_initialized:
        return True

    settings = get_settings()
    if not settings.FIREBASE_CREDENTIALS_PATH and not settings.FIREBASE_PROJECT_ID:
        return False

    try:
        import firebase_admin
        from firebase_admin import credentials

        if firebase_admin._apps:
            _firebase_initialized = True
            return True

        if settings.FIREBASE_CREDENTIALS_PATH and os.path.exists(settings.FIREBASE_CREDENTIALS_PATH):
            cred = credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
            firebase_admin.initialize_app(cred)
            _firebase_initialized = True
            return True

        if settings.FIREBASE_PROJECT_ID:
            firebase_admin.initialize_app(options={"projectId": settings.FIREBASE_PROJECT_ID})
            _firebase_initialized = True
            return True
    except Exception:
        return False

    return False


def verify_firebase_id_token(id_token: str) -> Optional[dict[str, Any]]:
    """Verify a Firebase ID token and return decoded claims, or None if unavailable/invalid."""
    if not init_firebase():
        return None
    try:
        from firebase_admin import auth

        return auth.verify_id_token(id_token)
    except Exception:
        return None
