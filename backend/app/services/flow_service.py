"""
Shared flowchart logic: build a flowchart from an SOP, keep versions,
and run the checks together with what the user decided about each warning.
"""
import json

from app import db
from app.bootstrap import graph_snapshot
from app.models import (
    IssueDecision, Workflow, WorkflowEdge, WorkflowNode, WorkflowVersion,
)
from app.services.parser import SOPParser
from app.services.validator import WorkflowValidator
from app.services.workflow_engine import WorkflowEngineService

parser = SOPParser()
validator = WorkflowValidator()


def build_workflow(sop, user_id, settings):
    """Read the SOP text, draw the flowchart and store it as version 1."""
    sentences = parser.segment_sentences(sop.raw_text)
    extraction = parser.extract_information(sentences, raw_text=sop.raw_text)
    graph = WorkflowEngineService.generate_from_extraction(extraction)

    # The parser's missing-role notes are already covered by the check on each
    # box, so only keep vague-wording notes, plus anything the parser was less
    # sure about than the administrator's confidence limit.
    ambiguities = [a for a in extraction["ambiguities"] if a.get("rule_code") != "V-08"]
    already = {a["sentence_id"] for a in ambiguities}
    limit = float(settings["confidence_threshold"])
    for item in extraction["extracted_items"]:
        if item.get("confidence", 1) < limit and item["sentence_id"] not in already:
            sentence = next((s for s in sentences if s["id"] == item["sentence_id"]), None)
            if sentence:
                already.add(item["sentence_id"])
                ambiguities.append({
                    "sentence_id": sentence["id"], "seq": sentence["seq"], "text": sentence["text"],
                    "reason": (f'Low confidence ({item["confidence"]:.0%}, limit {limit:.0%}): '
                               f'"{sentence["text"][:80]}" may not have been read correctly.'),
                    "rule_code": "V-10", "level": "Warning", "confidence": item["confidence"],
                })

    wf = Workflow(sop_id=sop.id, created_by=user_id, status="Generated",
                  current_version=1, ambiguities=json.dumps(ambiguities))
    db.session.add(wf)
    db.session.flush()

    id_map = {}
    for n in graph["nodes"]:
        new_id = f"{wf.id}_{n['id']}"
        id_map[n["id"]] = new_id
        db.session.add(WorkflowNode(
            id=new_id, workflow_id=wf.id, node_type=n["type"], label=n["label"],
            role=n.get("role", ""), condition=n.get("condition", ""),
            source_sentence=n.get("source_sentence", ""),
            pos_x=float(n["position"]["x"]), pos_y=float(n["position"]["y"]), version=1,
        ))
    for e in graph["edges"]:
        db.session.add(WorkflowEdge(
            id=f"{wf.id}_{e['id']}", workflow_id=wf.id,
            source=id_map.get(e["source"], e["source"]),
            target=id_map.get(e["target"], e["target"]),
            label=e.get("label", ""), version=1,
        ))
    db.session.flush()

    db.session.add(WorkflowVersion(
        workflow_id=wf.id, version=1, summary="Drawn from the SOP",
        snapshot=json.dumps(graph_snapshot(wf)), created_by=user_id,
    ))
    sop.status = "Workflow Generated"
    return wf


def save_version(wf, user_id, summary):
    """Every edit calls this: bump the version number and keep a snapshot."""
    db.session.flush()
    wf.current_version = (wf.current_version or 1) + 1
    db.session.add(WorkflowVersion(
        workflow_id=wf.id, version=wf.current_version, summary=summary[:250],
        snapshot=json.dumps(graph_snapshot(wf)), created_by=user_id,
    ))


def check(wf, nodes, edges):
    """Run the checks and attach the user's decision to each warning."""
    ambiguities = json.loads(wf.ambiguities or "[]")
    issues = validator.validate(nodes, edges, ambiguities)
    decisions = {d.issue_key: d.decision
                 for d in IssueDecision.query.filter_by(workflow_id=wf.id).all()}
    for issue in issues:
        issue["decision"] = decisions.get(issue["id"]) if issue["level"] == "Warning" else None
    return issues


def has_errors(issues):
    return any(i["level"] == "Error" for i in issues)
