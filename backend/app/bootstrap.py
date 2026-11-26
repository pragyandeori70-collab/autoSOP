"""
Start-up tasks. Safe to run every time the server starts.

 - creates any missing tables
 - adds the few columns that older databases do not have yet
 - folds the old corporate roles into the two roles the system now uses
 - makes sure there is an administrator and a demo user
 - gives older SOPs a project and older workflows a first version
"""
import json

import bcrypt
from sqlalchemy import inspect, text

from app import db
from app.models import SOP, Project, User, Workflow, WorkflowVersion

NEW_COLUMNS = [
    ("sops", "project_id", "VARCHAR(36)"),
    ("workflows", "ambiguities", "TEXT"),
]

DEFAULT_ACCOUNTS = [
    ("u_admin", "Administrator", "admin@workflow.com", "admin123", "Admin"),
    ("u_demo", "Demo User", "user@workflow.com", "user12345", "User"),
]


def _hash(password):
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def graph_snapshot(workflow):
    """Current nodes and edges as plain data, for a version snapshot."""
    nodes = [{
        "id": n.id, "type": n.node_type, "label": n.label, "role": n.role or "",
        "condition": n.condition or "", "source_sentence": n.source_sentence or "",
        "position": {"x": n.pos_x, "y": n.pos_y},
    } for n in workflow.nodes.all()]
    edges = [{
        "id": e.id, "source": e.source, "target": e.target, "label": e.label or "",
    } for e in workflow.edges.all()]
    return {"nodes": nodes, "edges": edges}


def bootstrap(app):
    with app.app_context():
        db.create_all()

        existing = inspect(db.engine)
        for table, column, ddl in NEW_COLUMNS:
            if column not in [c["name"] for c in existing.get_columns(table)]:
                db.session.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}"))
        db.session.commit()

        # Only two roles remain.
        for user in User.query.filter(~User.role.in_(["User", "Admin"])).all():
            user.role = "User"
        admin_user = db.session.get(User, "u_admin")
        if admin_user:
            admin_user.name = "Administrator"

        for uid, name, email, password, role in DEFAULT_ACCOUNTS:
            if not User.query.filter_by(email=email).first():
                db.session.add(User(id=uid, name=name, email=email,
                                    password_hash=_hash(password), role=role, is_active=True))
        db.session.commit()

        # Older SOPs without a project go into one per owner.
        orphans = SOP.query.filter_by(project_id=None).all()
        homes = {}
        for sop in orphans:
            if sop.owner_id not in homes:
                project = Project(owner_id=sop.owner_id, name="Earlier documents")
                db.session.add(project)
                db.session.flush()
                homes[sop.owner_id] = project.id
            sop.project_id = homes[sop.owner_id]

        # Older workflows get a first version so the history is never empty.
        for wf in Workflow.query.all():
            if not WorkflowVersion.query.filter_by(workflow_id=wf.id).first():
                wf.current_version = 1
                db.session.add(WorkflowVersion(
                    workflow_id=wf.id, version=1,
                    summary="Version before history was kept",
                    snapshot=json.dumps(graph_snapshot(wf)), created_by=wf.created_by,
                ))
        db.session.commit()
