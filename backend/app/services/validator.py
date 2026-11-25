"""
Workflow Validation Engine (Rules V-01 through V-11)
Ported from js/validation.js (FR-10, Table 6.4)
"""
from collections import deque

class WorkflowValidator:
    def __init__(self):
        self.rules = {
            "V-01": {"name": "Start Node Integrity", "default_level": "Error"},
            "V-02": {"name": "End Node Existence", "default_level": "Error"},
            "V-03": {"name": "Start Reachability", "default_level": "Error"},
            "V-04": {"name": "Dead-end Node Detection", "default_level": "Error"},
            "V-05": {"name": "Decision Branch Completeness", "default_level": "Error"},
            "V-06": {"name": "Complementary Condition Check", "default_level": "Warning"},
            "V-07": {"name": "Conflicting Rule Overlap", "default_level": "Warning"},
            "V-08": {"name": "Role Specification Check", "default_level": "Warning"},
            "V-09": {"name": "Loop Exit Guarantee", "default_level": "Warning"},
            "V-10": {"name": "Unresolved Ambiguity", "default_level": "Warning"},
            "V-11": {"name": "Source Sentence Traceability", "default_level": "Info"}
        }

    def validate(self, nodes, edges, unresolved_ambiguities=None):
        if unresolved_ambiguities is None:
            unresolved_ambiguities = []

        issues = []
        if not nodes:
            return issues

        node_map = {n["id"]: n for n in nodes}
        outgoing = {n["id"]: [] for n in nodes}
        incoming = {n["id"]: [] for n in nodes}

        for e in edges:
            src = e.get("source") or e.get("from")
            tgt = e.get("target") or e.get("to")
            if src in outgoing:
                outgoing[src].append(e)
            if tgt in incoming:
                incoming[tgt].append(e)

        # V-01: Start Node Integrity
        start_nodes = [n for n in nodes if n.get("type") == "start"]
        if not start_nodes:
            issues.append({
                "id": "iss_v01_missing",
                "rule_code": "V-01",
                "level": "Error",
                "node_id": None,
                "message": "No Start node exists in the workflow. A valid workflow must contain exactly one Start point."
            })
        else:
            for sn in start_nodes:
                if incoming.get(sn["id"]):
                    issues.append({
                        "id": f"iss_v01_{sn['id']}",
                        "rule_code": "V-01",
                        "level": "Error",
                        "node_id": sn["id"],
                        "message": f"Start node '{sn.get('label')}' has incoming transitions. Start nodes must have no incoming transitions."
                    })

        # V-02: End Node Existence
        end_nodes = [n for n in nodes if n.get("type") == "end"]
        if not end_nodes:
            issues.append({
                "id": "iss_v02_missing",
                "rule_code": "V-02",
                "level": "Error",
                "node_id": None,
                "message": "No End node exists in the workflow. A valid workflow must terminate in at least one designated End point."
            })

        # V-03: Reachability from Start
        if start_nodes:
            visited = set()
            queue = deque([start_nodes[0]["id"]])
            visited.add(start_nodes[0]["id"])

            while queue:
                curr = queue.popleft()
                for edge in outgoing.get(curr, []):
                    target_id = edge.get("target") or edge.get("to")
                    if target_id in node_map and target_id not in visited:
                        visited.add(target_id)
                        queue.append(target_id)

            for n in nodes:
                if n["id"] not in visited:
                    issues.append({
                        "id": f"iss_v03_{n['id']}",
                        "rule_code": "V-03",
                        "level": "Error",
                        "node_id": n["id"],
                        "message": f"Node '{n.get('label')}' cannot be reached from Start (disconnected node / dead branch)."
                    })

        # V-04: Dead-End Detection (Every non-End box has outgoing arrow)
        for n in nodes:
            if n.get("type") != "end":
                if not outgoing.get(n["id"]):
                    issues.append({
                        "id": f"iss_v04_{n['id']}",
                        "rule_code": "V-04",
                        "level": "Error",
                        "node_id": n["id"],
                        "message": f"Node '{n.get('label')}' is not an End node but has no outgoing transitions."
                    })

        # V-05: Decision Branch Completeness (At least two labeled branches)
        decision_nodes = [n for n in nodes if n.get("type") == "decision"]
        for d in decision_nodes:
            out_arrows = outgoing.get(d["id"], [])
            if len(out_arrows) < 2:
                issues.append({
                    "id": f"iss_v05_{d['id']}",
                    "rule_code": "V-05",
                    "level": "Error",
                    "node_id": d["id"],
                    "message": f"Decision node '{d.get('label')}' has only {len(out_arrows)} outgoing branch. Decisions must branch into at least 2 alternate paths."
                })
            else:
                unlabeled = [e for e in out_arrows if not (e.get("label") or "").strip()]
                if unlabeled:
                    issues.append({
                        "id": f"iss_v05_unlabeled_{d['id']}",
                        "rule_code": "V-05",
                        "level": "Warning",
                        "node_id": d["id"],
                        "message": f"Decision node '{d.get('label')}' has unlabeled outcome branches."
                    })

        # V-06: Complementary Condition Check
        for d in decision_nodes:
            cond = (d.get("condition") or d.get("label") or "").lower()
            if any(term in cond for term in [">", "above", "exceeds", "greater"]):
                out_arrows = outgoing.get(d["id"], [])
                has_otherwise = any(
                    any(neg in (e.get("label") or "").lower() for neg in ["no", "otherwise", "<=", "less", "rejected"])
                    for e in out_arrows
                )
                if not has_otherwise:
                    issues.append({
                        "id": f"iss_v06_{d['id']}",
                        "rule_code": "V-06",
                        "level": "Warning",
                        "node_id": d["id"],
                        "message": f"Condition '{d.get('label')}' specifies an upper threshold but lacks an explicit complementary (otherwise/lesser) outcome branch."
                    })

        # V-08: Role Specification Check
        activity_nodes = [n for n in nodes if n.get("type") == "activity"]
        for a in activity_nodes:
            role = a.get("role") or (a.get("data") or {}).get("role", "")
            if not role or not role.strip():
                issues.append({
                    "id": f"iss_v08_{a['id']}",
                    "rule_code": "V-08",
                    "level": "Warning",
                    "node_id": a["id"],
                    "message": f"Activity '{a.get('label')}' has no responsible role specified."
                })

        # V-10: Unresolved Ambiguity
        for amb in unresolved_ambiguities:
            issues.append({
                "id": f"iss_v10_{amb.get('sentence_id') or amb.get('id')}",
                "rule_code": "V-10",
                "level": "Warning",
                "node_id": None,
                "message": amb.get("reason") or f"Sentence '{amb.get('text')}' contains vague phrasing requiring clarification."
            })

        # V-11: Source Sentence Traceability
        for n in activity_nodes:
            source = n.get("source_sentence") or (n.get("data") or {}).get("source_sentence")
            if not source:
                issues.append({
                    "id": f"iss_v11_{n['id']}",
                    "rule_code": "V-11",
                    "level": "Info",
                    "node_id": n["id"],
                    "message": f"Activity node '{n.get('label')}' was created manually and has no source SOP sentence link."
                })

        return issues
