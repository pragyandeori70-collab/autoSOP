"""
Projects: a user's own projects, and adding an SOP (file or pasted text) to one.
Adding an SOP draws its flowchart straight away.
"""
from flask import Blueprint, g, jsonify, request

from app import db
from app.models import SOP, Project
from app.services import flow_service
from app.utils import ROLE_USER, auth_required, get_settings, log_action

projects_bp = Blueprint("projects", __name__)

ALLOWED_EXTENSIONS = {"pdf", "docx", "txt"}


def _own_project(project_id):
    """A project, only if it belongs to the signed-in user."""
    return Project.query.filter_by(id=project_id, owner_id=g.user.id).first_or_404()


def _read_file(file, filename):
    ext = filename.rsplit(".", 1)[1].lower()
    if ext == "pdf":
        import PyPDF2
        return "\n".join((page.extract_text() or "") for page in PyPDF2.PdfReader(file).pages)
    if ext == "docx":
        import docx
        return "\n".join(p.text for p in docx.Document(file).paragraphs if p.text.strip())
    return file.read().decode("utf-8", errors="ignore")


@projects_bp.route("", methods=["GET"])
@auth_required(ROLE_USER)
def list_projects():
    projects = (Project.query.filter_by(owner_id=g.user.id)
                .order_by(Project.updated_at.desc()).all())
    return jsonify({"projects": [p.to_dict() for p in projects]}), 200


@projects_bp.route("", methods=["POST"])
@auth_required(ROLE_USER)
def create_project():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Give the project a name."}), 400
    project = Project(owner_id=g.user.id, name=name[:150],
                      description=(data.get("description") or "").strip())
    db.session.add(project)
    db.session.commit()
    return jsonify({"project": project.to_dict()}), 201


@projects_bp.route("/<project_id>", methods=["GET"])
@auth_required(ROLE_USER)
def get_project(project_id):
    project = _own_project(project_id)
    documents = []
    for sop in project.sops.filter_by(is_deleted=False).order_by(SOP.created_at.desc()).all():
        wf = sop.workflows.first()
        item = sop.to_dict()
        item["workflow"] = None
        if wf:
            snap = {"nodes": [n.to_dict() for n in wf.nodes.all()],
                    "edges": [e.to_dict() for e in wf.edges.all()]}
            issues = flow_service.check(wf, snap["nodes"], snap["edges"])
            item["workflow"] = {
                "id": wf.id, "version": wf.current_version,
                "errors": sum(1 for i in issues if i["level"] == "Error"),
                "warnings": sum(1 for i in issues if i["level"] == "Warning"
                                and not i["decision"]),
            }
        documents.append(item)
    return jsonify({"project": project.to_dict(), "documents": documents}), 200


@projects_bp.route("/<project_id>/documents", methods=["POST"])
@auth_required(ROLE_USER)
def add_document(project_id):
    """Upload an SOP file or paste its text, then draw the flowchart."""
    project = _own_project(project_id)
    settings = get_settings()
    limit_mb = float(settings["upload_size_limit_mb"])
    limit_bytes = int(limit_mb * 1024 * 1024)

    if "file" in request.files:
        file = request.files["file"]
        if not file.filename:
            return jsonify({"error": "Choose a file first."}), 400
        if "." not in file.filename or file.filename.rsplit(".", 1)[1].lower() not in ALLOWED_EXTENSIONS:
            return jsonify({"error": "Only PDF, Word (.docx) and text files can be uploaded."}), 400
        file.seek(0, 2)
        size = file.tell()
        file.seek(0)
        if size > limit_bytes:
            return jsonify({"error": f"That file is {size / 1048576:.1f} MB. The limit is {limit_mb:g} MB."}), 413
        try:
            raw_text = _read_file(file, file.filename)
        except Exception:
            return jsonify({"error": "That file could not be read. Try saving it again, or paste the text instead."}), 400
        title = (request.form.get("title") or file.filename.rsplit(".", 1)[0]).strip()
        source = file.filename
        how = f"file {file.filename}"
    else:
        data = request.get_json(silent=True) or {}
        raw_text = (data.get("raw_text") or "").strip()
        title = (data.get("title") or "").strip()
        source = None
        how = "pasted text"
        if len(raw_text.encode("utf-8")) > limit_bytes:
            return jsonify({"error": f"That text is larger than the {limit_mb:g} MB limit."}), 413

    raw_text = (raw_text or "").strip()
    if not raw_text:
        return jsonify({"error": "No readable text was found. Paste the steps or choose a different file."}), 400
    if not title:
        return jsonify({"error": "Give the SOP a title."}), 400

    sop = SOP(owner_id=g.user.id, project_id=project.id, title=title[:200],
              raw_text=raw_text, source_file=source, status="Draft")
    db.session.add(sop)
    db.session.flush()
    wf = flow_service.build_workflow(sop, g.user.id, settings)
    project.updated_at = sop.created_at
    log_action(g.user.id, "UPLOAD", sop.id, f'"{title}" added to "{project.name}" from {how}')
    db.session.commit()

    return jsonify({"workflow_id": wf.id, "sop": sop.to_dict()}), 201
