"""
SOP to Flowchart - Flask application factory
CSMC502 Software Engineering Lab, Tezpur University
"""
import os
from datetime import timedelta

from dotenv import load_dotenv
from flask import Flask
from flask_cors import CORS
from flask_jwt_extended import JWTManager, get_jwt_identity, verify_jwt_in_request
from flask_migrate import Migrate
from flask_sqlalchemy import SQLAlchemy

load_dotenv()

db = SQLAlchemy()
migrate = Migrate()
jwt = JWTManager()


def create_app():
    app = Flask(__name__)

    app.config["SECRET_KEY"] = os.getenv("SECRET_KEY", "dev-secret-key")
    app.config["SQLALCHEMY_DATABASE_URI"] = os.getenv("DATABASE_URL", "sqlite:///dev.db")
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "jwt-dev-key")
    # Real expiry is set per token from the administrator's session timeout.
    app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(minutes=30)
    # The upload limit is an administrator setting checked in the upload route;
    # this is only a hard ceiling.
    app.config["MAX_CONTENT_LENGTH"] = 200 * 1024 * 1024

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    CORS(app, resources={r"/api/*": {"origins": "*"}}, expose_headers=["X-User-Role"])

    blacklisted_tokens = set()

    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(jwt_header, jwt_payload):
        return jwt_payload["jti"] in blacklisted_tokens

    app.blacklisted_tokens = blacklisted_tokens

    from app.routes.admin import admin_bp
    from app.routes.auth import auth_bp
    from app.routes.projects import projects_bp
    from app.routes.workflows import workflows_bp

    app.register_blueprint(auth_bp,      url_prefix="/api/auth")
    app.register_blueprint(projects_bp,  url_prefix="/api/projects")
    app.register_blueprint(workflows_bp, url_prefix="/api/workflows")
    app.register_blueprint(admin_bp,     url_prefix="/api/admin")

    @app.after_request
    def tell_browser_the_current_role(response):
        """
        Every reply carries the caller's current role, so the page notices an
        administrator's role change on the very next request.
        """
        try:
            verify_jwt_in_request(optional=True)
            user_id = get_jwt_identity()
            if user_id:
                from app.models import User
                user = db.session.get(User, user_id)
                if user and user.is_active:
                    response.headers["X-User-Role"] = user.role
        except Exception:
            pass
        return response

    @app.route("/")
    def index():
        return (
            "SOP to Flowchart API is running. "
            "Open the web app at http://localhost:5173",
            200,
        )

    @app.route("/api/health")
    def health():
        return {"status": "ok"}

    from app.bootstrap import bootstrap
    bootstrap(app)

    return app
