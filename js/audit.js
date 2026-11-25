/**
 * System Audit Logger (FR-17.4)
 * CSMC502 - Software Engineering Lab, Tezpur University
 */

export class AuditLogger {
  constructor() {
    this.logs = [
      {
        id: "log_init_1",
        timestamp: new Date(Date.now() - 3600000).toLocaleString(),
        user_name: "Abhijit Sinha (CSM25051)",
        user_role: "Reviewer / Approver",
        action: "SOP_UPLOAD",
        target: "Purchase Approval SOP (v1.0)",
        details: "Ingested Purchase Approval Standard Operating Procedure."
      },
      {
        id: "log_init_2",
        timestamp: new Date(Date.now() - 3550000).toLocaleString(),
        user_name: "Automatic Pipeline Worker",
        user_role: "System Service",
        action: "WORKFLOW_GENERATE",
        target: "wf_purchase_001",
        details: "Synthesized 10 workflow nodes, 10 edges, flagged 2 validation warnings (V-08, V-10)."
      }
    ];
    this.listeners = [];
  }

  log(action, target, details, user) {
    const entry = {
      id: `log_${Date.now().toString(36)}`,
      timestamp: new Date().toLocaleString(),
      user_name: user ? user.name : "Active Session User",
      user_role: user ? user.role : "User",
      action: action,
      target: target,
      details: details
    };
    this.logs.unshift(entry);
    this.listeners.forEach(fn => fn(this.logs));
    return entry;
  }

  getLogs() {
    return this.logs;
  }

  subscribe(callback) {
    this.listeners.push(callback);
  }
}
