"""
Administrator routes: users, system settings and the audit log.

There is nothing here (or anywhere else the administrator can reach) that
lists or opens anyone's SOPs or flowcharts.
"""
import bcrypt
from flask import Blueprint, g, jsonify, request

from app import db
from app.models import (
    ApprovalRequest, AuditLog, IssueDecision, Notification,
    Project, SOP, User, Workflow, WorkflowEdge, WorkflowNode,
    WorkflowVersion, gen_uuid,
)
from app.utils import (
    DEFAULT_SETTINGS, LLM_SERVICES, ROLE_ADMIN, ROLES, auth_required,
    get_settings, log_action, save_setting,
)

admin_bp = Blueprint("admin", __name__)

AUDIT_EVENTS = [
    "LOGIN", "LOGOUT", "UPLOAD", "EXPORT", "ROLE_CHANGE",
    "SETTING_CHANGE", "USER_CREATE", "USER_DEACTIVATE", "USER_DELETE", "PASSWORD_RESET",
]


def _hash(password):
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def _other_active_admins(excluding_id):
    return User.query.filter(User.role == ROLE_ADMIN, User.is_active.is_(True),
                             User.id != excluding_id).count()


# ── Users ──────────────────────────────────────────────────────────────────────
@admin_bp.route("/users", methods=["GET"])
@auth_required(ROLE_ADMIN)
def list_users():
    users = User.query.order_by(User.created_at.desc()).all()
    return jsonify({"users": [u.to_dict() for u in users]}), 200


@admin_bp.route("/users", methods=["POST"])
@auth_required(ROLE_ADMIN)
def create_user():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = data.get("role") or "User"

    if not name or not email:
        return jsonify({"error": "Name and email are both needed."}), 400
    if role not in ROLES:
        return jsonify({"error": "Role must be User or Admin."}), 400
    if len(password) < 8:
        return jsonify({"error": "The password needs at least 8 characters."}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Someone already has that email address."}), 409

    user = User(id=gen_uuid(), name=name, email=email, password_hash=_hash(password),
                role=role, is_active=True)
    db.session.add(user)
    log_action(g.user.id, "USER_CREATE", email, f"Created {name} ({email}) as {role}")
    db.session.commit()
    return jsonify({"user": user.to_dict()}), 201


@admin_bp.route("/users/<user_id>", methods=["PUT"])
@auth_required(ROLE_ADMIN)
def change_role(user_id):
    """Change a user's role. It applies from that user's next request."""
    user = db.session.get(User, user_id)
    if user is None:
        return jsonify({"error": "No such user."}), 404
    role = (request.get_json() or {}).get("role")
    if role not in ROLES:
        return jsonify({"error": "Role must be User or Admin."}), 400
    if role == user.role:
        return jsonify({"user": user.to_dict()}), 200

    if user.id == g.user.id:
        return jsonify({"error": "You cannot remove your own administrator role."}), 400
    if user.role == ROLE_ADMIN and user.is_active and _other_active_admins(user.id) == 0:
        return jsonify({"error": "There must always be at least one administrator."}), 400

    old = user.role
    user.role = role
    log_action(g.user.id, "ROLE_CHANGE", user.email, f"{user.name}: {old} → {role}")
    db.session.commit()
    return jsonify({"user": user.to_dict()}), 200


@admin_bp.route("/users/<user_id>/deactivate", methods=["POST"])
@auth_required(ROLE_ADMIN)
def deactivate_user(user_id):
    """The account is refused on its very next request, so they are signed out at once."""
    user = db.session.get(User, user_id)
    if user is None:
        return jsonify({"error": "No such user."}), 404
    if user.id == g.user.id:
        return jsonify({"error": "You cannot deactivate your own account."}), 400
    if user.role == ROLE_ADMIN and user.is_active and _other_active_admins(user.id) == 0:
        return jsonify({"error": "There must always be at least one active administrator."}), 400

    user.is_active = False
    log_action(g.user.id, "USER_DEACTIVATE", user.email, f"Deactivated {user.name}")
    db.session.commit()
    return jsonify({"user": user.to_dict()}), 200


@admin_bp.route("/users/<user_id>/reset-password", methods=["POST"])
@auth_required(ROLE_ADMIN)
def reset_password(user_id):
    user = db.session.get(User, user_id)
    if user is None:
        return jsonify({"error": "No such user."}), 404
    password = (request.get_json() or {}).get("password") or ""
    if len(password) < 8:
        return jsonify({"error": "The password needs at least 8 characters."}), 400
    user.password_hash = _hash(password)
    log_action(g.user.id, "PASSWORD_RESET", user.email, f"Reset the password for {user.name}")
    db.session.commit()
    return jsonify({"message": "Password reset."}), 200


@admin_bp.route("/users/<user_id>", methods=["DELETE"])
@auth_required(ROLE_ADMIN)
def delete_user(user_id):
    """Permanently delete a user account and its owned records."""
    user = db.session.get(User, user_id)
    if user is None:
        return jsonify({"error": "No such user."}), 404
    if user.id == g.user.id:
        return jsonify({"error": "You cannot delete your own account."}), 400
    if user.role == ROLE_ADMIN and user.is_active and _other_active_admins(user.id) == 0:
        return jsonify({"error": "There must always be at least one active administrator."}), 400

    name, email = user.name, user.email

    # Clean up workflows belonging to this user or their SOPs
    sop_ids = [s.id for s in SOP.query.filter_by(owner_id=user.id).all()]
    wfs = Workflow.query.filter(
        (Workflow.created_by == user.id) | (Workflow.sop_id.in_(sop_ids) if sop_ids else False)
    ).all()
    for wf in wfs:
        WorkflowVersion.query.filter_by(workflow_id=wf.id).delete(synchronize_session=False)
        IssueDecision.query.filter_by(workflow_id=wf.id).delete(synchronize_session=False)
        WorkflowEdge.query.filter_by(workflow_id=wf.id).delete(synchronize_session=False)
        WorkflowNode.query.filter_by(workflow_id=wf.id).delete(synchronize_session=False)
        ApprovalRequest.query.filter_by(workflow_id=wf.id).delete(synchronize_session=False)
        db.session.delete(wf)

    ApprovalRequest.query.filter(
        (ApprovalRequest.requested_by == user.id) | (ApprovalRequest.assigned_to == user.id)
    ).delete(synchronize_session=False)
    SOP.query.filter_by(owner_id=user.id).delete(synchronize_session=False)
    Project.query.filter_by(owner_id=user.id).delete(synchronize_session=False)
    Notification.query.filter_by(user_id=user.id).delete(synchronize_session=False)
    AuditLog.query.filter_by(user_id=user.id).delete(synchronize_session=False)

    db.session.delete(user)
    log_action(g.user.id, "USER_DELETE", email, f"Deleted account {name} ({email})")
    db.session.commit()
    return jsonify({"message": f"Deleted {name}."}), 200


# ── System settings ────────────────────────────────────────────────────────────
def _clean_settings(data):
    """Return (clean values for the keys sent, error message or None)."""
    clean = {}
    try:
        if "upload_size_limit_mb" in data:
            v = float(data["upload_size_limit_mb"])
            if not 1 <= v <= 100:
                return None, "The upload limit must be between 1 and 100 MB."
            clean["upload_size_limit_mb"] = int(v) if v == int(v) else v
        if "session_timeout_minutes" in data:
            v = int(data["session_timeout_minutes"])
            if not 5 <= v <= 1440:
                return None, "The session timeout must be between 5 and 1440 minutes."
            clean["session_timeout_minutes"] = v
        if "confidence_threshold" in data:
            v = float(data["confidence_threshold"])
            if not 0 <= v <= 1:
                return None, "The confidence limit must be between 0 and 1."
            clean["confidence_threshold"] = round(v, 2)
    except (TypeError, ValueError):
        return None, "Enter numbers for the limits."
    if "llm_service" in data:
        if data["llm_service"] not in LLM_SERVICES:
            return None, "Unknown LLM service."
        clean["llm_service"] = data["llm_service"]
    return clean, None


@admin_bp.route("/settings", methods=["GET"])
@auth_required(ROLE_ADMIN)
def read_settings():
    return jsonify({"settings": get_settings(), "llm_services": LLM_SERVICES,
                    "defaults": DEFAULT_SETTINGS}), 200


@admin_bp.route("/settings", methods=["PUT"])
@auth_required(ROLE_ADMIN)
def change_settings():
    clean, error = _clean_settings(request.get_json() or {})
    if error:
        return jsonify({"error": error}), 400

    current = get_settings()
    for key, value in clean.items():
        if current[key] != value:
            save_setting(key, value, g.user.id)
            log_action(g.user.id, "SETTING_CHANGE", key, f"{key}: {current[key]} → {value}")
    db.session.commit()
    return jsonify({"settings": get_settings()}), 200


# ── Audit log ──────────────────────────────────────────────────────────────────
@admin_bp.route("/audit-logs", methods=["GET"])
@auth_required(ROLE_ADMIN)
def audit_logs():
    page = max(int(request.args.get("page", 1)), 1)
    per_page = min(max(int(request.args.get("per_page", 25)), 1), 100)
    action = (request.args.get("action") or "").strip()

    query = AuditLog.query
    if action:
        query = query.filter(AuditLog.action == action)
    paged = query.order_by(AuditLog.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)
    return jsonify({
        "logs": [l.to_dict() for l in paged.items],
        "total": paged.total, "page": paged.page, "pages": paged.pages,
        "events": AUDIT_EVENTS,
    }), 200
