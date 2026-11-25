"""
Flowchart routes. Everything here belongs to the signed-in general user:
a flowchart that is not theirs looks like it does not exist.
"""
import json
from datetime import datetime

from flask import Blueprint, Response, abort, g, jsonify, request

from app import db
from app.bootstrap import graph_snapshot
from app.models import (
    IssueDecision, Workflow, WorkflowEdge, WorkflowNode, WorkflowVersion,
)
from app.services import exporters, flow_service
from app.services.scenarios import run_scenarios
from app.utils import ROLE_USER, auth_required, log_action

workflows_bp = Blueprint("workflows", __name__)

DECISIONS = {"fixed", "kept", "rejected"}


def _own_workflow(wf_id):
    wf = db.session.get(Workflow, wf_id)
    if wf is None or wf.sop is None or wf.sop.owner_id != g.user.id:
        abort(404)
    return wf


def _payload(wf):
    graph = graph_snapshot(wf)
    issues = flow_service.check(wf, graph["nodes"], graph["edges"])
    history = (WorkflowVersion.query.filter_by(workflow_id=wf.id)
               .order_by(WorkflowVersion.version.desc()).all())
    return {
        "workflow": {
            "id": wf.id,
            "title": wf.sop.title if wf.sop else "Flowchart",
            "project_id": wf.sop.project_id if wf.sop else None,
            "project_name": wf.sop.project.name if wf.sop and wf.sop.project else None,
            "current_version": wf.current_version,
            "nodes": graph["nodes"],
            "edges": graph["edges"],
        },
        "issues": issues,
        "history": [h.to_dict() for h in history],
        "can_export": not flow_service.has_errors(issues),
    }


@workflows_bp.route("/<wf_id>", methods=["GET"])
@auth_required(ROLE_USER)
def get_workflow(wf_id):
    return jsonify(_payload(_own_workflow(wf_id))), 200


@workflows_bp.route("/<wf_id>/versions/<int:number>", methods=["GET"])
@auth_required(ROLE_USER)
def get_version(wf_id, number):
    """An older version, to look at only."""
    wf = _own_workflow(wf_id)
    row = WorkflowVersion.query.filter_by(workflow_id=wf.id, version=number).first_or_404()
    graph = json.loads(row.snapshot)
    issues = flow_service.check(wf, graph["nodes"], graph["edges"])
    return jsonify({"version": row.to_dict(), "nodes": graph["nodes"],
                    "edges": graph["edges"], "issues": issues}), 200


# ── Boxes ──────────────────────────────────────────────────────────────────────
@workflows_bp.route("/<wf_id>/nodes", methods=["POST"])
@auth_required(ROLE_USER)
def add_node(wf_id):
    wf = _own_workflow(wf_id)
    data = request.get_json() or {}
    kind = data.get("type", "activity")
    if kind not in ("activity", "decision", "start", "end"):
        return jsonify({"error": "Unknown kind of box."}), 400
    if kind == "start" and wf.nodes.filter_by(node_type="start").count():
        return jsonify({"error": "There is already a Start box."}), 400

    default = {"activity": "New step", "decision": "New question", "start": "Start", "end": "End"}[kind]
    label = (data.get("label") or default).strip()[:200]
    pos = data.get("position") or {}
    node = WorkflowNode(
        workflow_id=wf.id, node_type=kind, label=label,
        role=(data.get("role") or "").strip(), condition=(data.get("condition") or "").strip(),
        source_sentence="", pos_x=float(pos.get("x", 300)), pos_y=float(pos.get("y", 200)),
        version=wf.current_version + 1,
    )
    db.session.add(node)
    flow_service.save_version(wf, g.user.id, f'Added box "{label}"')
    db.session.commit()
    return jsonify(_payload(wf)), 201


@workflows_bp.route("/<wf_id>/nodes/<node_id>", methods=["PUT"])
@auth_required(ROLE_USER)
def update_node(wf_id, node_id):
    wf = _own_workflow(wf_id)
    node = WorkflowNode.query.filter_by(workflow_id=wf.id, id=node_id).first_or_404()
    data = request.get_json() or {}

    changes = []
    if "label" in data:
        label = (data["label"] or "").strip()
        if not label:
            return jsonify({"error": "A box needs some text."}), 400
        if label != node.label:
            changes.append("text")
        node.label = label[:200]
    if "role" in data and (data["role"] or "").strip() != (node.role or ""):
        node.role = (data["role"] or "").strip()
        changes.append("who does it")
    if "condition" in data and (data["condition"] or "").strip() != (node.condition or ""):
        node.condition = (data["condition"] or "").strip()
        changes.append("condition")

    if changes:
        flow_service.save_version(wf, g.user.id, f'Edited box "{node.label}" ({", ".join(changes)})')
    db.session.commit()
    return jsonify(_payload(wf)), 200


@workflows_bp.route("/<wf_id>/nodes/<node_id>", methods=["DELETE"])
@auth_required(ROLE_USER)
def delete_node(wf_id, node_id):
    wf = _own_workflow(wf_id)
    node = WorkflowNode.query.filter_by(workflow_id=wf.id, id=node_id).first_or_404()
    label = node.label
    WorkflowEdge.query.filter(
        (WorkflowEdge.workflow_id == wf.id)
        & ((WorkflowEdge.source == node_id) | (WorkflowEdge.target == node_id))
    ).delete(synchronize_session=False)
    db.session.delete(node)
    flow_service.save_version(wf, g.user.id, f'Deleted box "{label}"')
    db.session.commit()
    return jsonify(_payload(wf)), 200


@workflows_bp.route("/<wf_id>/layout", methods=["PUT"])
@auth_required(ROLE_USER)
def save_layout(wf_id):
    """Where the boxes sit. Moving a box is not an edit, so no new version."""
    wf = _own_workflow(wf_id)
    positions = (request.get_json() or {}).get("positions") or {}
    for node in wf.nodes.all():
        if node.id in positions:
            node.pos_x = float(positions[node.id].get("x", node.pos_x))
            node.pos_y = float(positions[node.id].get("y", node.pos_y))
    db.session.commit()
    return jsonify({"ok": True}), 200


# ── Arrows ─────────────────────────────────────────────────────────────────────
@workflows_bp.route("/<wf_id>/edges", methods=["POST"])
@auth_required(ROLE_USER)
def add_edge(wf_id):
    wf = _own_workflow(wf_id)
    data = request.get_json() or {}
    source, target = data.get("source"), data.get("target")
    ids = {n.id: n for n in wf.nodes.all()}
    if source not in ids or target not in ids:
        return jsonify({"error": "Both ends of an arrow must be boxes in this flowchart."}), 400
    if source == target:
        return jsonify({"error": "An arrow cannot go from a box back to itself."}), 400
    if wf.edges.filter_by(source=source, target=target).count():
        return jsonify({"error": "Those two boxes are already joined."}), 400

    label = (data.get("label") or "").strip()[:100]
    db.session.add(WorkflowEdge(workflow_id=wf.id, source=source, target=target,
                                label=label, version=wf.current_version + 1))
    flow_service.save_version(
        wf, g.user.id, f'Added arrow "{ids[source].label}" → "{ids[target].label}"')
    db.session.commit()
    return jsonify(_payload(wf)), 201


@workflows_bp.route("/<wf_id>/edges/<edge_id>", methods=["PUT"])
@auth_required(ROLE_USER)
def update_edge(wf_id, edge_id):
    wf = _own_workflow(wf_id)
    edge = WorkflowEdge.query.filter_by(workflow_id=wf.id, id=edge_id).first_or_404()
    label = ((request.get_json() or {}).get("label") or "").strip()[:100]
    if label != (edge.label or ""):
        edge.label = label
        flow_service.save_version(wf, g.user.id, f'Changed an arrow\'s condition to "{label or "none"}"')
    db.session.commit()
    return jsonify(_payload(wf)), 200


@workflows_bp.route("/<wf_id>/edges/<edge_id>", methods=["DELETE"])
@auth_required(ROLE_USER)
def delete_edge(wf_id, edge_id):
    wf = _own_workflow(wf_id)
    edge = WorkflowEdge.query.filter_by(workflow_id=wf.id, id=edge_id).first_or_404()
    db.session.delete(edge)
    flow_service.save_version(wf, g.user.id, "Deleted an arrow")
    db.session.commit()
    return jsonify(_payload(wf)), 200


# ── Warnings, checks and test scenarios ────────────────────────────────────────
@workflows_bp.route("/<wf_id>/issues/decision", methods=["POST"])
@auth_required(ROLE_USER)
def decide_issue(wf_id):
    """Mark a warning fixed, keep it, or reject it. Errors cannot be dismissed."""
    wf = _own_workflow(wf_id)
    data = request.get_json() or {}
    key, decision = data.get("issue_key"), data.get("decision")

    graph = graph_snapshot(wf)
    issue = next((i for i in flow_service.check(wf, graph["nodes"], graph["edges"]) if i["id"] == key), None)
    if issue is None:
        return jsonify({"error": "That problem is no longer in the flowchart."}), 404
    if issue["level"] == "Error":
        return jsonify({"error": "Errors cannot be set aside. Fix them in the flowchart."}), 400

    existing = IssueDecision.query.filter_by(workflow_id=wf.id, issue_key=key).first()
    if decision in (None, "", "open"):
        if existing:
            db.session.delete(existing)
    elif decision in DECISIONS:
        if existing:
            existing.decision, existing.decided_by, existing.decided_at = decision, g.user.id, datetime.utcnow()
        else:
            db.session.add(IssueDecision(workflow_id=wf.id, issue_key=key,
                                         decision=decision, decided_by=g.user.id))
    else:
        return jsonify({"error": "Choose fixed, keep or reject."}), 400
    db.session.commit()
    return jsonify(_payload(wf)), 200


@workflows_bp.route("/<wf_id>/checks", methods=["POST"])
@auth_required(ROLE_USER)
def run_checks(wf_id):
    return jsonify(_payload(_own_workflow(wf_id))), 200


@workflows_bp.route("/<wf_id>/scenarios", methods=["POST"])
@auth_required(ROLE_USER)
def run_test_scenarios(wf_id):
    wf = _own_workflow(wf_id)
    graph = graph_snapshot(wf)
    scenarios = run_scenarios(graph["nodes"], graph["edges"])
    return jsonify({"scenarios": scenarios,
                    "passed": sum(1 for s in scenarios if s["outcome"] == "pass"),
                    "failed": sum(1 for s in scenarios if s["outcome"] != "pass")}), 200


# ── Export ─────────────────────────────────────────────────────────────────────
@workflows_bp.route("/<wf_id>/export/<fmt>", methods=["GET"])
@auth_required(ROLE_USER)
def export(wf_id, fmt):
    if fmt not in ("json", "svg", "docx"):
        return jsonify({"error": "Export as JSON, SVG or Word."}), 400
    wf = _own_workflow(wf_id)
    graph = graph_snapshot(wf)
    issues = flow_service.check(wf, graph["nodes"], graph["edges"])
    if flow_service.has_errors(issues):
        count = sum(1 for i in issues if i["level"] == "Error")
        return jsonify({"error": f"Fix the {count} error{'s' if count != 1 else ''} before exporting."}), 409

    title = wf.sop.title
    project = wf.sop.project.name if wf.sop.project else None
    history = [h.to_dict() for h in WorkflowVersion.query.filter_by(workflow_id=wf.id)
               .order_by(WorkflowVersion.version.desc()).all()]
    safe = "".join(c if c.isalnum() or c in "-_" else "_" for c in title).strip("_").lower() or "flowchart"
    name = f"{safe}_v{wf.current_version}"

    if fmt == "json":
        body = json.dumps({
            "title": title, "project": project, "version": wf.current_version,
            "exported_at": datetime.utcnow().isoformat() + "Z",
            "nodes": graph["nodes"], "edges": graph["edges"],
            "checks": issues, "history": history,
        }, indent=2)
        mime, ext = "application/json", "json"
    elif fmt == "svg":
        body = exporters.to_svg(f"{title} (version {wf.current_version})", graph["nodes"], graph["edges"])
        mime, ext = "image/svg+xml", "svg"
    else:
        body = exporters.to_docx({
            "title": title, "project": project, "version": wf.current_version,
            "nodes": graph["nodes"], "edges": graph["edges"], "issues": issues,
            "scenarios": run_scenarios(graph["nodes"], graph["edges"]), "history": history,
        })
        mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        ext = "docx"

    log_action(g.user.id, "EXPORT", wf.id, f'"{title}" version {wf.current_version} as {ext.upper()}')
    db.session.commit()
    return Response(body, mimetype=mime,
                    headers={"Content-Disposition": f'attachment; filename="{name}.{ext}"'})
