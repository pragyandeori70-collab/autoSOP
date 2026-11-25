/**
 * Automated Test Scenario & Branch Coverage Engine (FR-14, Section 6.6, Section 12.3)
 * CSMC502 - Software Engineering Lab, Tezpur University
 */

export class WorkflowTestingEngine {
  constructor() {}

  /**
   * Find decision points and all complete paths from Start to End
   */
  generateTestScenarios(workflow) {
    if (!workflow || !workflow.nodes) {
      return { scenarios: [], coverage: 0, totalBranches: 0, coveredBranches: 0 };
    }

    const nodes = workflow.nodes;
    const edges = workflow.edges;

    const nodeMap = new Map(nodes.map(n => [n.id, n]));
    const outgoing = new Map(nodes.map(n => [n.id, []]));

    edges.forEach(e => {
      if (outgoing.has(e.from)) outgoing.get(e.from).push(e);
    });

    const startNodes = nodes.filter(n => n.type === "start");
    const endNodes = nodes.filter(n => n.type === "end");
    const decisionNodes = nodes.filter(n => n.type === "decision");

    // Total branches across all decision nodes
    let totalDecisionBranches = 0;
    decisionNodes.forEach(d => {
      totalDecisionBranches += (outgoing.get(d.id) || []).length;
    });

    if (startNodes.length === 0 || endNodes.length === 0) {
      return { scenarios: [], coverage: 0, totalBranches: totalDecisionBranches, coveredBranches: 0 };
    }

    // Traverse all paths from Start to End using DFS
    const allPaths = [];
    const maxPaths = 20; // safety ceiling

    function dfs(currentNodeId, currentPath, currentEdges, visitedNodes) {
      if (allPaths.length >= maxPaths) return;
      const node = nodeMap.get(currentNodeId);
      if (!node) return;

      const newPath = [...currentPath, currentNodeId];
      const newVisited = new Set(visitedNodes);
      newVisited.add(currentNodeId);

      if (node.type === "end") {
        allPaths.push({
          nodePath: newPath,
          edges: currentEdges
        });
        return;
      }

      const outEdges = outgoing.get(currentNodeId) || [];
      for (const edge of outEdges) {
        if (!newVisited.has(edge.to)) {
          dfs(edge.to, newPath, [...currentEdges, edge], newVisited);
        }
      }
    }

    dfs(startNodes[0].id, [], [], new Set());

    // Compute branch coverage
    const coveredEdges = new Set();
    const scenarios = allPaths.map((p, idx) => {
      const branchesCovered = [];
      p.edges.forEach(e => {
        const fromNode = nodeMap.get(e.from);
        if (fromNode && fromNode.type === "decision") {
          coveredEdges.add(e.id);
          branchesCovered.push(`${fromNode.label}: ${e.label || "Branch"}`);
        }
      });

      // Construct a meaningful test input description based on branch decisions
      let inputDesc = `Execution Test Run #${idx + 1}`;
      if (branchesCovered.length > 0) {
        inputDesc = branchesCovered.join(" | ");
      }

      return {
        id: `TS-${String(idx + 1).padStart(2, '0')}`,
        name: `Scenario ${idx + 1}: ${p.nodePath.map(id => nodeMap.get(id)?.label || id).slice(1, 4).join(" → ")}`,
        input: inputDesc,
        expected_path: p.nodePath,
        branches_covered: branchesCovered,
        description: `Verifies end-to-end traversal reaching ${nodeMap.get(p.nodePath[p.nodePath.length - 1])?.label || 'End'}.`
      };
    });

    const coveredDecisionBranches = coveredEdges.size;
    const coveragePercent = totalDecisionBranches > 0 
      ? Math.min(100, Math.round((coveredDecisionBranches / totalDecisionBranches) * 100))
      : 100;

    return {
      scenarios,
      totalBranches: totalDecisionBranches,
      coveredBranches: coveredDecisionBranches,
      coveragePercent: coveragePercent,
      coverageSummary: `${coveragePercent}% Branch Coverage (${coveredDecisionBranches}/${totalDecisionBranches} decision paths exercised)`
    };
  }
}
