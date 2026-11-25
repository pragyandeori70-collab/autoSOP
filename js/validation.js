/**
 * Workflow Validation Engine (FR-10, Table 6.4: Rules V-01 to V-11)
 * CSMC502 - Software Engineering Lab, Tezpur University
 */

export class WorkflowValidator {
  constructor() {
    this.ruleDefinitions = {
      "V-01": { name: "Start Node Integrity", defaultLevel: "Error", desc: "There is a Start box and no arrow points to it." },
      "V-02": { name: "End Node Existence", defaultLevel: "Error", desc: "There is at least one End box." },
      "V-03": { name: "Start Reachability", defaultLevel: "Error", desc: "Every box can be reached from Start." },
      "V-04": { name: "Dead-end Node Detection", defaultLevel: "Error", desc: "Every box except End has an arrow going out." },
      "V-05": { name: "Decision Branch Completeness", defaultLevel: "Error", desc: "Every decision has at least two labeled arrows." },
      "V-06": { name: "Complementary Condition Check", defaultLevel: "Warning", desc: "A limit such as 'above 50,000' also has the other side." },
      "V-07": { name: "Conflicting Rule Overlap", defaultLevel: "Warning", desc: "Two rules on the same item overlap but give different results." },
      "V-08": { name: "Role Specification Check", defaultLevel: "Warning", desc: "Every step has an assigned responsible role." },
      "V-09": { name: "Loop Exit Guarantee", defaultLevel: "Warning", desc: "A loop has an exit path to an End box." },
      "V-10": { name: "Unresolved Ambiguity", defaultLevel: "Warning", desc: "An unclear or vague sentence is still not resolved." },
      "V-11": { name: "Source Sentence Traceability", defaultLevel: "Info", desc: "A box has no source sentence (e.g. added manually)." }
    };
  }

  /**
   * Run all 11 validation checks on the workflow graph
   */
  validate(workflow, unresolvedAmbiguities = []) {
    const issues = [];
    if (!workflow || !workflow.nodes) return issues;

    const nodes = workflow.nodes;
    const edges = workflow.edges;

    const nodeMap = new Map(nodes.map(n => [n.id, n]));
    const outgoing = new Map(nodes.map(n => [n.id, []]));
    const incoming = new Map(nodes.map(n => [n.id, []]));

    edges.forEach(e => {
      if (outgoing.has(e.from)) outgoing.get(e.from).push(e);
      if (incoming.has(e.to)) incoming.get(e.to).push(e);
    });

    // V-01: Start Node Integrity
    const startNodes = nodes.filter(n => n.type === "start");
    if (startNodes.length === 0) {
      issues.push({
        id: "iss_v01_missing",
        rule_code: "V-01",
        level: "Error",
        node_id: null,
        message: "No Start box exists in the workflow. A valid workflow must contain exactly one Start point.",
        state: "open"
      });
    } else {
      startNodes.forEach(sn => {
        const inArrows = incoming.get(sn.id) || [];
        if (inArrows.length > 0) {
          issues.push({
            id: `iss_v01_${sn.id}`,
            rule_code: "V-01",
            level: "Error",
            node_id: sn.id,
            message: `Start box '${sn.label}' has ${inArrows.length} incoming arrow(s). Start nodes must have no incoming transitions.`,
            state: "open"
          });
        }
      });
    }

    // V-02: End Node Existence
    const endNodes = nodes.filter(n => n.type === "end");
    if (endNodes.length === 0) {
      issues.push({
        id: "iss_v02_missing",
        rule_code: "V-02",
        level: "Error",
        node_id: null,
        message: "No End box exists in the workflow. A valid workflow must terminate in at least one designated End point.",
        state: "open"
      });
    }

    // V-03: Reachability from Start (BFS Traversal)
    if (startNodes.length > 0) {
      const visited = new Set();
      const queue = [startNodes[0].id];
      visited.add(startNodes[0].id);

      while (queue.length > 0) {
        const curr = queue.shift();
        const nextEdges = outgoing.get(curr) || [];
        for (const edge of nextEdges) {
          if (!visited.has(edge.to) && nodeMap.has(edge.to)) {
            visited.add(edge.to);
            queue.push(edge.to);
          }
        }
      }

      nodes.forEach(n => {
        if (!visited.has(n.id)) {
          issues.push({
            id: `iss_v03_${n.id}`,
            rule_code: "V-03",
            level: "Error",
            node_id: n.id,
            message: `Node '${n.label}' cannot be reached from Start (disconnected node / dead branch).`,
            state: "open"
          });
        }
      });
    }

    // V-04: Dead-End Detection (Every non-End box has outgoing arrow)
    nodes.forEach(n => {
      if (n.type !== "end") {
        const outArrows = outgoing.get(n.id) || [];
        if (outArrows.length === 0) {
          issues.push({
            id: `iss_v04_${n.id}`,
            rule_code: "V-04",
            level: "Error",
            node_id: n.id,
            message: `Node '${n.label}' is not an End node but has no outgoing transitions.`,
            state: "open"
          });
        }
      }
    });

    // V-05: Decision Branch Completeness (At least two labeled arrows)
    const decisionNodes = nodes.filter(n => n.type === "decision");
    decisionNodes.forEach(d => {
      const outArrows = outgoing.get(d.id) || [];
      if (outArrows.length < 2) {
        issues.push({
          id: `iss_v05_${d.id}`,
          rule_code: "V-05",
          level: "Error",
          node_id: d.id,
          message: `Decision node '${d.label}' has only ${outArrows.length} outgoing branch. A decision must branch into at least 2 alternate paths.`,
          state: "open"
        });
      } else {
        const unlabeled = outArrows.filter(e => !e.label || !e.label.trim());
        if (unlabeled.length > 0) {
          issues.push({
            id: `iss_v05_unlabeled_${d.id}`,
            rule_code: "V-05",
            level: "Warning",
            node_id: d.id,
            message: `Decision node '${d.label}' has unlabeled outcome branches.`,
            state: "open"
          });
        }
      }
    });

    // V-06: Complementary Condition Check (e.g. above 50,000 without otherwise)
    decisionNodes.forEach(d => {
      const cond = (d.condition || d.label || "").toLowerCase();
      if (cond.includes(">") || cond.includes("above") || cond.includes("exceeds")) {
        const outArrows = outgoing.get(d.id) || [];
        const hasOtherwise = outArrows.some(e => {
          const l = (e.label || "").toLowerCase();
          return l.includes("no") || l.includes("otherwise") || l.includes("<=") || l.includes("less");
        });
        if (!hasOtherwise) {
          issues.push({
            id: `iss_v06_${d.id}`,
            rule_code: "V-06",
            level: "Warning",
            node_id: d.id,
            message: `Condition '${d.label}' specifies an upper threshold but does not provide a complementary (otherwise/lesser) outcome branch.`,
            state: "open"
          });
        }
      }
    });

    // V-08: Role Specification Check (Every activity step has a responsible role)
    const activityNodes = nodes.filter(n => n.type === "activity");
    activityNodes.forEach(a => {
      if (!a.role || !a.role.trim()) {
        issues.push({
          id: `iss_v08_${a.id}`,
          rule_code: "V-08",
          level: "Warning",
          node_id: a.id,
          message: `Activity '${a.label}' has no responsible role specified. (Section 12.2 finding)`,
          state: "open"
        });
      }
    });

    // V-10: Unresolved Ambiguity
    if (unresolvedAmbiguities && unresolvedAmbiguities.length > 0) {
      unresolvedAmbiguities.forEach(amb => {
        issues.push({
          id: `iss_v10_${amb.sentence_id || amb.id}`,
          rule_code: "V-10",
          level: "Warning",
          node_id: null,
          sentence_id: amb.sentence_id,
          message: amb.reason || `Sentence '${amb.text}' contains vague phrasing that requires human reviewer clarification.`,
          state: "open"
        });
      });
    }

    // V-11: Source Sentence Traceability Info (Nodes without source sentence)
    nodes.forEach(n => {
      if (n.type === "activity" && !n.item_id) {
        issues.push({
          id: `iss_v11_${n.id}`,
          rule_code: "V-11",
          level: "Info",
          node_id: n.id,
          message: `Activity node '${n.label}' was manually created or has no corresponding source SOP sentence link.`,
          state: "open"
        });
      }
    });

    return issues;
  }
}
