"""
Shared helpers: access check, audit log, system settings.

Roles in the system:
  "User"  - general user. Works on their own projects only.
  "Admin" - administrator. Manages users, settings and the audit log, and
            deliberately has no access to anyone's SOPs or workflows.
"""
import json
from datetime import datetime
from functools import wraps

from flask import g, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from app import db
from app.models import AuditLog, SystemSetting, User

ROLE_USER = "User"
ROLE_ADMIN = "Admin"
ROLES = [ROLE_USER, ROLE_ADMIN]

# ── System settings ────────────────────────────────────────────────────────────
DEFAULT_SETTINGS = {
    "upload_size_limit_mb": 20,
    "session_timeout_minutes": 30,
    "llm_service": "none",
    "confidence_threshold": 0.8,
}
LLM_SERVICES = ["none", "gemini", "openai", "local"]


def get_settings():
    """All settings, falling back to the defaults for anything not saved yet."""
    values = dict(DEFAULT_SETTINGS)
    for row in SystemSetting.query.all():
        if row.key in values:
            try:
                values[row.key] = json.loads(row.value)
            except ValueError:
                pass
    return values


def save_setting(key, value, user_id):
    row = db.session.get(SystemSetting, key)
    if row is None:
        row = SystemSetting(key=key, value=json.dumps(value))
        db.session.add(row)
    else:
        row.value = json.dumps(value)
    row.updated_by = user_id
    row.updated_at = datetime.utcnow()


# ── Access check ───────────────────────────────────────────────────────────────
def auth_required(role=None):
    """
    Require a valid login. The user is loaded from the database on every
    request, so a deactivated account is refused straight away and a changed
    role applies on the very next request.
    """
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = db.session.get(User, get_jwt_identity())
            if user is None or not user.is_active:
                return jsonify({"error": "Your account is not active. Please sign in again."}), 401
            if role and user.role != role:
                return jsonify({"error": "You do not have access to this page."}), 403
            g.user = user
            return fn(*args, **kwargs)
        return jwt_required()(wrapper)
    return decorator


# ── Audit log ──────────────────────────────────────────────────────────────────
def log_action(user_id, action, target=None, details=None):
    """Add an audit entry. The caller commits."""
    db.session.add(AuditLog(
        user_id=user_id,
        action=action,
        target=target or "",
        details=details or "",
        ip_address=request.remote_addr if request else None,
    ))
