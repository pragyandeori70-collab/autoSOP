"""
Test scenarios: walk every route from Start to End through the flowchart.

Each decision box splits the walk, so every combination of answers becomes one
scenario. A scenario passes when it reaches an End box, and fails when it
stops at a box with no way out or goes round a loop.
"""
MAX_SCENARIOS = 24
MAX_VISITS_PER_BOX = 2


def run_scenarios(nodes, edges):
    node_map = {n["id"]: n for n in nodes}
    outgoing = {n["id"]: [] for n in nodes}
    for e in edges:
        if e["source"] in outgoing and e["target"] in node_map:
            outgoing[e["source"]].append(e)

    starts = [n for n in nodes if n["type"] == "start"]
    if not starts:
        return [{
            "id": "s1", "name": "Whole flowchart", "choices": [], "steps": [],
            "outcome": "fail", "message": "There is no Start box, so nothing can be run.",
        }]

    results = []

    def finish(steps, outcome, message):
        number = len(results) + 1
        choices = [{"decision": s["label"], "answer": s["taken"]}
                   for s in steps if s["type"] == "decision" and s["taken"]]
        if choices:
            name = "; ".join(f'{c["decision"]} → {c["answer"] or "?"}' for c in choices)
        else:
            name = "Straight through"
        results.append({
            "id": f"s{number}", "name": name, "choices": choices,
            "steps": steps, "outcome": outcome, "message": message,
        })

    def walk(node_id, steps, visits):
        if len(results) >= MAX_SCENARIOS:
            return
        node = node_map[node_id]
        step = {"node_id": node_id, "label": node["label"], "type": node["type"],
                "role": node.get("role") or "", "taken": ""}
        steps = steps + [step]

        if node["type"] == "end":
            finish(steps, "pass", "Reaches the End box.")
            return
        outs = outgoing.get(node_id, [])
        if not outs:
            finish(steps, "fail", f'Stops at "{node["label"]}", which has no arrow leaving it.')
            return
        if visits.get(node_id, 0) >= MAX_VISITS_PER_BOX:
            finish(steps, "fail", f'Goes round a loop through "{node["label"]}" without finding a way out.')
            return

        visits = {**visits, node_id: visits.get(node_id, 0) + 1}
        for edge in outs:
            branch = dict(step, taken=edge.get("label") or "")
            walk(edge["target"], steps[:-1] + [branch], visits)

    walk(starts[0]["id"], [], {})
    return results
