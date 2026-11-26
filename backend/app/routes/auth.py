"""
Sign in, sign out, who am I.
Accounts are created by an administrator, so there is no self-registration.
"""
from datetime import datetime, timedelta

import bcrypt
from flask import Blueprint, current_app, g, jsonify, request
from flask_jwt_extended import (
    create_access_token, create_refresh_token, get_jwt, get_jwt_identity, jwt_required,
)

from app import db
from app.models import User, gen_uuid
from app.utils import auth_required, get_settings, log_action

auth_bp = Blueprint("auth", __name__)


def _tokens_for(user_id):
    """Both tokens last as long as the administrator's session timeout."""
    lifetime = timedelta(minutes=int(get_settings()["session_timeout_minutes"]))
    return (
        create_access_token(identity=user_id, expires_delta=lifetime),
        create_refresh_token(identity=user_id, expires_delta=lifetime),
    )


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not name or not email or not password:
        return jsonify({"error": "Enter your full name, email and password."}), 400
    if len(password) < 8:
        return jsonify({"error": "The password needs at least 8 characters."}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with that email address already exists."}), 409

    hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
    user = User(
        id=gen_uuid(),
        name=name[:120],
        email=email[:120],
        password_hash=hashed,
        role="User",
        is_active=True,
    )
    db.session.add(user)
    db.session.flush()
    log_action(user.id, "USER_CREATE", user.email, f"Self-registered account ({name})")
    db.session.commit()

    return jsonify({"user": user.to_dict(), "message": "Account created."}), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Enter your email and password."}), 400

    user = User.query.filter_by(email=email).first()
    if user is None or not bcrypt.checkpw(password.encode(), user.password_hash.encode()):
        return jsonify({"error": "That email and password do not match."}), 401
    if not user.is_active:
        return jsonify({"error": "This account has been deactivated. Ask an administrator for help."}), 403

    user.last_login = datetime.utcnow()
    log_action(user.id, "LOGIN", user.email, "Signed in")
    db.session.commit()

    access, refresh = _tokens_for(user.id)
    return jsonify({"access_token": access, "refresh_token": refresh, "user": user.to_dict()}), 200


@auth_bp.route("/refresh", methods=["POST"])
@jwt_required(refresh=True)
def refresh():
    user = db.session.get(User, get_jwt_identity())
    if user is None or not user.is_active:
        return jsonify({"error": "Your account is not active."}), 401
    lifetime = timedelta(minutes=int(get_settings()["session_timeout_minutes"]))
    return jsonify({"access_token": create_access_token(identity=user.id, expires_delta=lifetime)}), 200


@auth_bp.route("/logout", methods=["POST"])
@jwt_required()
def logout():
    current_app.blacklisted_tokens.add(get_jwt()["jti"])
    user_id = get_jwt_identity()
    if db.session.get(User, user_id):
        log_action(user_id, "LOGOUT", None, "Signed out")
        db.session.commit()
    return jsonify({"message": "Signed out."}), 200


@auth_bp.route("/me", methods=["GET"])
@auth_required()
def me():
    return jsonify({"user": g.user.to_dict()}), 200


@auth_bp.route("/profile", methods=["PUT"])
@auth_required()
def update_profile():
    data = request.get_json() or {}
    user = g.user

    if "name" in data:
        name = (data.get("name") or "").strip()
        if not name:
            return jsonify({"error": "Your name cannot be empty."}), 400
        user.name = name[:120]

    if "email" in data:
        email = (data.get("email") or "").strip().lower()
        if not email:
            return jsonify({"error": "Your email cannot be empty."}), 400
        if email != user.email:
            if User.query.filter_by(email=email).first():
                return jsonify({"error": "Someone else is already using that email address."}), 409
            user.email = email[:120]

    db.session.commit()
    return jsonify({"user": user.to_dict()}), 200
