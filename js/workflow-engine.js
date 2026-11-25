/**
 * Workflow Graph Synthesis & State Engine
 * CSMC502 - Software Engineering Lab, Tezpur University
 * Corresponds to FR-07 (Workflow Generation), FR-12 (Workflow Editing), FR-15 (Version Management)
 */

export class WorkflowEngine {
  constructor() {
    this.currentWorkflow = null;
    this.versionHistory = [];
  }

  /**
   * Automatically generate structured workflow graph from extracted SOP items (FR-07)
   */
  generateFromExtraction(sopData) {
    const { sentences, extractedItems, ambiguities } = sopData;
    const versionId = `v_${Date.now().toString(36)}`;
    const wfId = `wf_${Date.now().toString(36)}`;

    const nodes = [];
    const edges = [];
    let edgeSeq = 1;

    // Start Node (FR-07.6)
    const startNode = {
      id: "n_start",
      type: "start",
      label: "Start",
      role: "",
      x: 360,
      y: 40,
      item_id: null
    };
    nodes.push(startNode);
    let prevNodeId = "n_start";
    let yPos = 140;

    // Process extracted items
    extractedItems.forEach((item, index) => {
      const isCond = item.type === "condition";
      const isApproval = item.type === "approval";

      if (isCond) {
        // Decision Node (FR-07.3)
        const decId = `n_dec_${index + 1}`;
        const decLabel = item.text.length > 32 ? item.text.slice(0, 30) + "..." : item.text;
        
        nodes.push({
          id: decId,
          type: "decision",
          label: decLabel,
          role: "",
          condition: item.condition || item.text,
          x: 360,
          y: yPos,
          item_id: item.id
        });

        edges.push({
          id: `e_${edgeSeq++}`,
          from: prevNodeId,
          to: decId,
          label: ""
        });

        // Generate alternative branches (FR-07.5)
        const actYesId = `n_act_yes_${index + 1}`;
        const actNoId = `n_act_no_${index + 1}`;
        const branchRole = item.role || "Responsible Officer";

        nodes.push({
          id: actYesId,
          type: "activity",
          label: "Process / Approve Request",
          role: branchRole,
          x: 180,
          y: yPos + 110,
          item_id: item.id,
          is_approval: true
        });

        nodes.push({
          id: actNoId,
          type: "activity",
          label: "Alternative Review / Escalation",
          role: "Alternate Authority",
          x: 540,
          y: yPos + 110,
          item_id: item.id,
          is_approval: true
        });

        edges.push({
          id: `e_${edgeSeq++}`,
          from: decId,
          to: actYesId,
          label: "Yes / Condition Met"
        });

        edges.push({
          id: `e_${edgeSeq++}`,
          from: decId,
          to: actNoId,
          label: "No (otherwise)"
        });

        // Convergence Node
        const convId = `n_conv_${index + 1}`;
        nodes.push({
          id: convId,
          type: "activity",
          label: "Proceed to Next Action",
          role: branchRole,
          x: 360,
          y: yPos + 220,
          item_id: item.id
        });

        edges.push({
          id: `e_${edgeSeq++}`,
          from: actYesId,
          to: convId,
          label: ""
        });

        edges.push({
          id: `e_${edgeSeq++}`,
          from: actNoId,
          to: convId,
          label: ""
        });

        prevNodeId = convId;
        yPos += 310;
      } else {
        // Activity Node (FR-07.2)
        const actId = `n_act_${index + 1}`;
        const actLabel = item.text.length > 40 ? item.text.slice(0, 38) + "..." : item.text;

        nodes.push({
          id: actId,
          type: "activity",
          label: actLabel,
          role: item.role || "",
          x: 360,
          y: yPos,
          item_id: item.id,
          is_approval: isApproval
        });

        edges.push({
          id: `e_${edgeSeq++}`,
          from: prevNodeId,
          to: actId,
          label: ""
        });

        prevNodeId = actId;
        yPos += 110;
      }
    });

    // End Node (FR-07.6)
    const endNode = {
      id: "n_end",
      type: "end",
      label: "End",
      role: "",
      x: 360,
      y: yPos,
      item_id: null
    };
    nodes.push(endNode);

    edges.push({
      id: `e_${edgeSeq++}`,
      from: prevNodeId,
      to: "n_end",
      label: ""
    });

    const workflow = {
      id: wfId,
      version: "v1.0",
      status: "Generated", // Generated -> Under Review -> Approved (FR-13.3)
      created_at: new Date().toISOString(),
      nodes: nodes,
      edges: edges,
      sentences: sentences,
      extracted_items: extractedItems,
      validation_issues: []
    };

    this.currentWorkflow = workflow;
    this.versionHistory = [{
      version_no: "v1.0",
      version_id: versionId,
      status: "Generated",
      timestamp: new Date().toLocaleTimeString(),
      change_note: "Initial auto-generated workflow from SOP text.",
      data: JSON.parse(JSON.stringify(workflow))
    }];

    return workflow;
  }

  /**
   * Edit node attributes (FR-12.1, FR-12.2)
   */
  updateNode(nodeId, updates, currentUserRole = "General User") {
    if (!this.currentWorkflow) return null;
    const node = this.currentWorkflow.nodes.find(n => n.id === nodeId);
    if (!node) return null;

    Object.assign(node, updates);

    // If workflow was approved, modify creates a new version with status Under Review (FR-13.5)
    this.handlePostEditState("Updated node: " + (updates.label || node.label));
    return node;
  }

  /**
   * Add a new workflow node (FR-12.3)
   */
  addNode(newNode) {
    if (!this.currentWorkflow) return null;
    this.currentWorkflow.nodes.push(newNode);
    this.handlePostEditState("Added node: " + newNode.label);
    return newNode;
  }

  /**
   * Delete a workflow node and clean up connected edges (FR-12.3)
   */
  deleteNode(nodeId) {
    if (!this.currentWorkflow) return;
    this.currentWorkflow.nodes = this.currentWorkflow.nodes.filter(n => n.id !== nodeId);
    this.currentWorkflow.edges = this.currentWorkflow.edges.filter(e => e.from !== nodeId && e.to !== nodeId);
    this.handlePostEditState("Deleted node " + nodeId);
  }

  /**
   * Add or update an edge (FR-12.4, FR-12.5)
   */
  addEdge(fromNode, toNode, label = "") {
    if (!this.currentWorkflow) return null;
    const edgeId = `e_${Date.now().toString(36)}`;
    const edge = { id: edgeId, from: fromNode, to: toNode, label: label };
    this.currentWorkflow.edges.push(edge);
    this.handlePostEditState("Added connection");
    return edge;
  }

  deleteEdge(edgeId) {
    if (!this.currentWorkflow) return;
    this.currentWorkflow.edges = this.currentWorkflow.edges.filter(e => e.id !== edgeId);
    this.handlePostEditState("Removed connection");
  }

  /**
   * If workflow was approved, modification saves it as a new version with status Under Review (FR-13.5)
   */
  handlePostEditState(note) {
    if (!this.currentWorkflow) return;
    if (this.currentWorkflow.status === "Approved") {
      const nextVer = `v${this.versionHistory.length + 1}.0`;
      this.currentWorkflow.version = nextVer;
      this.currentWorkflow.status = "Under Review";
      this.versionHistory.unshift({
        version_no: nextVer,
        version_id: `v_${Date.now().toString(36)}`,
        status: "Under Review",
        timestamp: new Date().toLocaleTimeString(),
        change_note: `${note} (Created new version from previously approved workflow)`,
        data: JSON.parse(JSON.stringify(this.currentWorkflow))
      });
    } else {
      this.currentWorkflow.status = "Under Review";
    }
  }

  /**
   * Explicit approval by Reviewer (FR-13.2, FR-13.4)
   */
  approveWorkflow(approverName) {
    if (!this.currentWorkflow) return { success: false, error: "No active workflow" };
    this.currentWorkflow.status = "Approved";
    const ver = this.versionHistory[0];
    if (ver) {
      ver.status = "Approved";
      ver.change_note += ` [Formally approved by ${approverName}]`;
    }
    return { success: true, status: "Approved" };
  }
}
