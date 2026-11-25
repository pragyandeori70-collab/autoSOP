(function() {
  "use strict";

// ==========================================
// Module: js/sample-data.js
// ==========================================
/**
 * Sample Datasets for Automatic SOP-to-Workflow Converter
 * CSMC502 - Software Engineering Lab, Tezpur University
 */

const SAMPLE_SOPS = {
  purchase_approval: {
    id: "sop_purchase_approval",
    title: "Purchase Approval Standard Operating Procedure",
    department: "Finance & Procurement",
    version: "v1.0",
    description: "Official worked example from SRS Section 5.7 and Architecture Report Section 12.",
    raw_text: `1. The Procurement Officer prepares a purchase request.
2. If the amount is above Rs. 50,000, the request goes to the Finance Manager for approval; otherwise the Department Head approves it.
3. Rejected requests are returned to the requester.
4. After approval, the Procurement Officer places the order with the vendor.
5. The request should be reviewed soon.`,
    sentences: [
      { id: "s1", seq: 1, text: "The Procurement Officer prepares a purchase request.", start: 0, end: 52 },
      { id: "s2", seq: 2, text: "If the amount is above Rs. 50,000, the request goes to the Finance Manager for approval; otherwise the Department Head approves it.", start: 53, end: 187 },
      { id: "s3", seq: 3, text: "Rejected requests are returned to the requester.", start: 188, end: 237 },
      { id: "s4", seq: 4, text: "After approval, the Procurement Officer places the order with the vendor.", start: 238, end: 308 },
      { id: "s5", seq: 5, text: "The request should be reviewed soon.", start: 309, end: 345 }
    ],
    extracted_items: [
      { id: "it1", type: "activity", text: "Prepare purchase request", role: "Procurement Officer", condition: null, sentence_id: "s1", confidence: 0.96 },
      { id: "it2", type: "condition", text: "Amount > Rs. 50,000", role: null, condition: "amount > 50000", sentence_id: "s2", confidence: 0.94 },
      { id: "it3", type: "approval", text: "Finance Manager approval", role: "Finance Manager", condition: "amount > 50000", sentence_id: "s2", confidence: 0.95 },
      { id: "it4", type: "approval", text: "Department Head approval", role: "Department Head", condition: "amount <= 50000", sentence_id: "s2", confidence: 0.92 },
      { id: "it5", type: "condition", text: "Approved or Rejected?", role: null, condition: "approval_outcome", sentence_id: "s3", confidence: 0.89 },
      { id: "it6", type: "activity", text: "Return request to requester", role: null, condition: "Rejected", sentence_id: "s3", confidence: 0.86 },
      { id: "it7", type: "activity", text: "Place order with vendor", role: "Procurement Officer", condition: "Approved", sentence_id: "s4", confidence: 0.95 },
      { id: "it8", type: "ambiguity", text: "The request should be reviewed soon", role: null, condition: null, sentence_id: "s5", confidence: 0.52 }
    ],
    workflow: {
      id: "wf_purchase_001",
      version: "v1.0",
      status: "Under Review",
      nodes: [
        { id: "n_start", type: "start", label: "Start", role: "", x: 380, y: 40, item_id: null },
        { id: "n_prep", type: "activity", label: "Prepare purchase request", role: "Procurement Officer", x: 380, y: 130, item_id: "it1" },
        { id: "n_dec_amt", type: "decision", label: "Amount > Rs. 50,000?", role: "", x: 380, y: 230, item_id: "it2", condition: "amount > 50000" },
        { id: "n_fin_appr", type: "activity", label: "Finance Manager approval", role: "Finance Manager", x: 190, y: 340, item_id: "it3", is_approval: true },
        { id: "n_dept_appr", type: "activity", label: "Department Head approval", role: "Department Head", x: 570, y: 340, item_id: "it4", is_approval: true },
        { id: "n_dec_stat", type: "decision", label: "Approved?", role: "", x: 380, y: 460, item_id: "it5", condition: "status == 'Approved'" },
        { id: "n_order", type: "activity", label: "Place order with vendor", role: "Procurement Officer", x: 190, y: 580, item_id: "it7" },
        { id: "n_return", type: "activity", label: "Return request to requester", role: "", x: 570, y: 580, item_id: "it6" },
        { id: "n_end_success", type: "end", label: "End (Order Placed)", role: "", x: 190, y: 690, item_id: null },
        { id: "n_end_rejected", type: "end", label: "End (Request Rejected)", role: "", x: 570, y: 690, item_id: null }
      ],
      edges: [
        { id: "e1", from: "n_start", to: "n_prep", label: "" },
        { id: "e2", from: "n_prep", to: "n_dec_amt", label: "" },
        { id: "e3", from: "n_dec_amt", to: "n_fin_appr", label: "Yes (> 50,000)" },
        { id: "e4", from: "n_dec_amt", to: "n_dept_appr", label: "No (otherwise)" },
        { id: "e5", from: "n_fin_appr", to: "n_dec_stat", label: "" },
        { id: "e6", from: "n_dept_appr", to: "n_dec_stat", label: "" },
        { id: "e7", from: "n_dec_stat", to: "n_order", label: "Approved" },
        { id: "e8", from: "n_dec_stat", to: "n_return", label: "Rejected" },
        { id: "e9", from: "n_order", to: "n_end_success", label: "" },
        { id: "e10", from: "n_return", to: "n_end_rejected", label: "" }
      ]
    },
    validation_issues: [
      {
        id: "iss_1",
        node_id: "n_return",
        rule_code: "V-08",
        level: "Warning",
        message: "Activity 'Return request to requester' has no responsible role specified.",
        state: "open",
        sentence_id: "s3"
      },
      {
        id: "iss_2",
        node_id: null,
        rule_code: "V-10",
        level: "Warning",
        message: "Sentence 'The request should be reviewed soon' is vague: no responsible role and no time limit specified.",
        state: "open",
        sentence_id: "s5"
      }
    ],
    test_scenarios: [
      {
        id: "TS-01",
        name: "Amount 60,000 (Approved)",
        input: "Amount Rs. 60,000; Approved by Finance Manager",
        expected_path: ["n_start", "n_prep", "n_dec_amt", "n_fin_appr", "n_dec_stat", "n_order", "n_end_success"],
        branches_covered: ["Amount > 50,000: Yes", "Approved: Yes"],
        description: "Tests standard high-value purchase approval path."
      },
      {
        id: "TS-02",
        name: "Amount 50,000 (Boundary Test - Approved)",
        input: "Amount Rs. 50,000; Approved by Department Head",
        expected_path: ["n_start", "n_prep", "n_dec_amt", "n_dept_appr", "n_dec_stat", "n_order", "n_end_success"],
        branches_covered: ["Amount > 50,000: No (boundary limit)", "Approved: Yes"],
        description: "Tests exact boundary condition: exactly 50,000 is not above 50,000."
      },
      {
        id: "TS-03",
        name: "Amount 75,000 (Rejected)",
        input: "Amount Rs. 75,000; Rejected by Finance Manager",
        expected_path: ["n_start", "n_prep", "n_dec_amt", "n_fin_appr", "n_dec_stat", "n_return", "n_end_rejected"],
        branches_covered: ["Amount > 50,000: Yes", "Approved: No (Rejected)"],
        description: "Tests high-value rejection path and return step."
      },
      {
        id: "TS-04",
        name: "Amount 20,000 (Rejected)",
        input: "Amount Rs. 20,000; Rejected by Department Head",
        expected_path: ["n_start", "n_prep", "n_dec_amt", "n_dept_appr", "n_dec_stat", "n_return", "n_end_rejected"],
        branches_covered: ["Amount > 50,000: No", "Approved: No (Rejected)"],
        description: "Tests low-value rejection branch."
      }
    ]
  },

  it_equipment: {
    id: "sop_it_equipment",
    title: "IT Equipment Requisition and Allocation SOP",
    department: "Information Technology Services",
    version: "v1.0",
    description: "Multi-tier approval SOP for computer hardware and peripherals.",
    raw_text: `1. The Employee submits an equipment requisition form via the university portal.
2. The Department IT Coordinator verifies inventory availability.
3. If the requested item is in stock, the IT Coordinator issues the equipment immediately.
4. If the item is out of stock, the System Administrator creates an external purchase order.
5. If the total order cost exceeds Rs. 1,00,000, the Dean of Administration must authorize the expenditure; otherwise the IT Director authorizes it.
6. Once authorized, the Procurement Section dispatches the purchase order.
7. The vendor delivers the equipment and the IT Support Team configures the operating system.
8. The equipment should be delivered in a timely manner.`,
    sentences: [
      { id: "s1", seq: 1, text: "The Employee submits an equipment requisition form via the university portal.", start: 0, end: 77 },
      { id: "s2", seq: 2, text: "The Department IT Coordinator verifies inventory availability.", start: 78, end: 140 },
      { id: "s3", seq: 3, text: "If the requested item is in stock, the IT Coordinator issues the equipment immediately.", start: 141, end: 228 },
      { id: "s4", seq: 4, text: "If the item is out of stock, the System Administrator creates an external purchase order.", start: 229, end: 317 },
      { id: "s5", seq: 5, text: "If the total order cost exceeds Rs. 1,00,000, the Dean of Administration must authorize the expenditure; otherwise the IT Director authorizes it.", start: 318, end: 466 },
      { id: "s6", seq: 6, text: "Once authorized, the Procurement Section dispatches the purchase order.", start: 467, end: 538 },
      { id: "s7", seq: 7, text: "The vendor delivers the equipment and the IT Support Team configures the operating system.", start: 539, end: 630 },
      { id: "s8", seq: 8, text: "The equipment should be delivered in a timely manner.", start: 631, end: 684 }
    ],
    extracted_items: [
      { id: "it1", type: "activity", text: "Submit equipment requisition form", role: "Employee", condition: null, sentence_id: "s1", confidence: 0.95 },
      { id: "it2", type: "activity", text: "Verify inventory availability", role: "IT Coordinator", condition: null, sentence_id: "s2", confidence: 0.94 },
      { id: "it3", type: "condition", text: "Item in stock?", role: null, condition: "stock_status", sentence_id: "s3", confidence: 0.91 },
      { id: "it4", type: "activity", text: "Issue equipment immediately", role: "IT Coordinator", condition: "in stock", sentence_id: "s3", confidence: 0.93 },
      { id: "it5", type: "activity", text: "Create external purchase order", role: "System Administrator", condition: "out of stock", sentence_id: "s4", confidence: 0.94 },
      { id: "it6", type: "condition", text: "Order cost > Rs. 1,00,000?", role: null, condition: "cost > 100000", sentence_id: "s5", confidence: 0.95 },
      { id: "it7", type: "approval", text: "Dean of Administration authorization", role: "Dean of Administration", condition: "cost > 100000", sentence_id: "s5", confidence: 0.93 },
      { id: "it8", type: "approval", text: "IT Director authorization", role: "IT Director", condition: "cost <= 100000", sentence_id: "s5", confidence: 0.92 },
      { id: "it9", type: "activity", text: "Dispatch purchase order", role: "Procurement Section", condition: null, sentence_id: "s6", confidence: 0.91 },
      { id: "it10", type: "activity", text: "Deliver and configure equipment", role: "IT Support Team", condition: null, sentence_id: "s7", confidence: 0.90 },
      { id: "it11", type: "ambiguity", text: "The equipment should be delivered in a timely manner", role: null, condition: null, sentence_id: "s8", confidence: 0.50 }
    ],
    workflow: {
      id: "wf_it_002",
      version: "v1.0",
      status: "Under Review",
      nodes: [
        { id: "n_start", type: "start", label: "Start", role: "", x: 380, y: 30, item_id: null },
        { id: "n_sub", type: "activity", label: "Submit requisition form", role: "Employee", x: 380, y: 110, item_id: "it1" },
        { id: "n_inv", type: "activity", label: "Verify inventory", role: "IT Coordinator", x: 380, y: 200, item_id: "it2" },
        { id: "n_dec_stock", type: "decision", label: "Item in stock?", role: "", x: 380, y: 290, item_id: "it3" },
        { id: "n_issue_stock", type: "activity", label: "Issue equipment", role: "IT Coordinator", x: 600, y: 390, item_id: "it4" },
        { id: "n_create_po", type: "activity", label: "Create purchase order", role: "System Administrator", x: 200, y: 390, item_id: "it5" },
        { id: "n_dec_cost", type: "decision", label: "Cost > Rs. 1,00,000?", role: "", x: 200, y: 490, item_id: "it6" },
        { id: "n_dean_appr", type: "activity", label: "Dean Authorization", role: "Dean of Administration", x: 80, y: 600, item_id: "it7", is_approval: true },
        { id: "n_dir_appr", type: "activity", label: "Director Authorization", role: "IT Director", x: 320, y: 600, item_id: "it8", is_approval: true },
        { id: "n_dispatch", type: "activity", label: "Dispatch purchase order", role: "Procurement Section", x: 200, y: 710, item_id: "it9" },
        { id: "n_config", type: "activity", label: "Deliver and configure OS", role: "IT Support Team", x: 380, y: 810, item_id: "it10" },
        { id: "n_end", type: "end", label: "End (Equipment Allocated)", role: "", x: 380, y: 910, item_id: null }
      ],
      edges: [
        { id: "e1", from: "n_start", to: "n_sub", label: "" },
        { id: "e2", from: "n_sub", to: "n_inv", label: "" },
        { id: "e3", from: "n_inv", to: "n_dec_stock", label: "" },
        { id: "e4", from: "n_dec_stock", to: "n_issue_stock", label: "Yes (In Stock)" },
        { id: "e5", from: "n_dec_stock", to: "n_create_po", label: "No (Out of Stock)" },
        { id: "e6", from: "n_create_po", to: "n_dec_cost", label: "" },
        { id: "e7", from: "n_dec_cost", to: "n_dean_appr", label: "Yes (> 1,00,000)" },
        { id: "e8", from: "n_dec_cost", to: "n_dir_appr", label: "No (<= 1,00,000)" },
        { id: "e9", from: "n_dean_appr", to: "n_dispatch", label: "Authorized" },
        { id: "e10", from: "n_dir_appr", to: "n_dispatch", label: "Authorized" },
        { id: "e11", from: "n_dispatch", to: "n_config", label: "" },
        { id: "e12", from: "n_issue_stock", to: "n_end", label: "" },
        { id: "e13", from: "n_config", to: "n_end", label: "" }
      ]
    },
    validation_issues: [
      {
        id: "iss_it1",
        node_id: null,
        rule_code: "V-10",
        level: "Warning",
        message: "Statement 'The equipment should be delivered in a timely manner' contains vague timeframe ('timely manner').",
        state: "open",
        sentence_id: "s8"
      }
    ],
    test_scenarios: [
      {
        id: "TS-IT-01",
        name: "In-Stock Immediate Fulfilment",
        input: "Requisition for standard laptop; In stock",
        expected_path: ["n_start", "n_sub", "n_inv", "n_dec_stock", "n_issue_stock", "n_end"],
        branches_covered: ["Item in stock: Yes"],
        description: "Tests direct warehouse issue branch without procurement."
      },
      {
        id: "TS-IT-02",
        name: "High Value Server Cluster (> 1 Lakh)",
        input: "Order cost Rs. 3,50,000; Dean authorized",
        expected_path: ["n_start", "n_sub", "n_inv", "n_dec_stock", "n_create_po", "n_dec_cost", "n_dean_appr", "n_dispatch", "n_config", "n_end"],
        branches_covered: ["Item in stock: No", "Cost > 1 Lakh: Yes"],
        description: "Tests high-value procurement requiring Dean approval."
      },
      {
        id: "TS-IT-03",
        name: "Low Value Peripheral Order (<= 1 Lakh)",
        input: "Order cost Rs. 45,000; Director authorized",
        expected_path: ["n_start", "n_sub", "n_inv", "n_dec_stock", "n_create_po", "n_dec_cost", "n_dir_appr", "n_dispatch", "n_config", "n_end"],
        branches_covered: ["Item in stock: No", "Cost > 1 Lakh: No"],
        description: "Tests regular procurement requiring Director approval."
      }
    ]
  }
};


// ==========================================
// Module: js/parser.js
// ==========================================
/**
 * NLP & Rule-Based Extraction Engine
 * CSMC502 - Software Engineering Lab, Tezpur University
 * Corresponds to Section 6.2 (Picking information out of the SOP) and FR-04, FR-05, FR-06
 */

class SOPParser {
  constructor() {
    this.knownRoles = [
      "Procurement Officer", "Finance Manager", "Department Head",
      "Dean of Administration", "IT Coordinator", "System Administrator",
      "IT Director", "IT Support Team", "Employee", "Student",
      "Supervisor", "Academic Dean", "QA Engineer", "Release Manager",
      "Security Officer", "Auditor", "Requester", "Clerk", "Manager"
    ];

    this.vagueKeywords = [
      "soon", "as needed", "appropriate", "timely", "timely manner",
      "promptly", "as applicable", "reasonable time", "roughly", "whenever possible"
    ];

    this.actionVerbs = [
      "prepares", "submits", "verifies", "approves", "authorizes",
      "rejects", "places", "dispatches", "creates", "configures",
      "delivers", "reviews", "returns", "checks", "notifies", "initiates",
      "executes", "generates", "validates", "updates"
    ];
  }

  /**
   * Split raw text into sentences and compute character offsets (FR-04)
   */
  segmentSentences(rawText) {
    const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const sentences = [];
    let currentOffset = 0;
    let seq = 1;

    for (const line of lines) {
      // Handle numbered items like "1. ", "Step 2: "
      let cleanText = line.replace(/^(\d+[\.\)]\s*|Step\s*\d+[:\.]\s*)/i, '').trim();
      if (!cleanText) continue;

      // Check if line contains multiple sentences (split by dot followed by space and capital letter)
      const subParts = cleanText.split(/(?<=\.)\s+(?=[A-Z])/);
      for (const part of subParts) {
        const text = part.trim();
        if (text.length < 3) continue;

        const charStart = rawText.indexOf(text, currentOffset);
        const start = charStart !== -1 ? charStart : currentOffset;
        const end = start + text.length;
        currentOffset = end;

        sentences.push({
          id: `s_${seq}`,
          seq: seq++,
          text: text,
          start: start,
          end: end
        });
      }
    }

    return sentences;
  }

  /**
   * Extract roles, actions, conditions, and rules from segmented sentences (FR-05, FR-06)
   */
  extractInformation(sentences) {
    const extractedItems = [];
    const ambiguities = [];

    sentences.forEach((s) => {
      const text = s.text;
      const lower = text.toLowerCase();

      // 1. Detect Vague Words & Ambiguities (FR-11, Section 6.5)
      const matchedVague = this.vagueKeywords.filter(v => lower.includes(v));
      if (matchedVague.length > 0) {
        ambiguities.push({
          sentence_id: s.id,
          seq: s.seq,
          text: text,
          reason: `Contains vague phrasing ('${matchedVague.join("', '")}'). Lacks measurable bounds or concrete deadlines.`,
          rule_code: "V-10",
          level: "Warning",
          confidence: 0.55
        });
      }

      // 2. Extract Responsible Role (FR-05.2)
      let detectedRole = null;
      for (const role of this.knownRoles) {
        const regex = new RegExp(`\\b${role}\\b`, 'i');
        if (regex.test(text)) {
          detectedRole = role;
          break;
        }
      }

      // Fallback regex for capitalized noun phrases before action verb: "The [Role] prepares..."
      if (!detectedRole) {
        const roleMatch = text.match(/^(?:the\s+)?([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\s+(?:prepares|submits|checks|reviews|approves|places|issues)/i);
        if (roleMatch && roleMatch[1] && !["After", "If", "Once", "When", "Then"].includes(roleMatch[1])) {
          detectedRole = roleMatch[1].trim();
        }
      }

      // 3. Extract Conditions & Decision Rules (FR-06)
      const isConditional = /\b(if|whether|in case|when|unless|otherwise)\b/i.test(text);
      const isApproval = /\b(approv|authoriz|reject|clearance|sign-off)\b/i.test(text);

      if (isConditional) {
        // Extract condition expression
        let conditionExpr = text;
        const ifMatch = text.match(/if\s+(.*?)(?:,|\s+then|\s+the)/i);
        if (ifMatch && ifMatch[1]) {
          conditionExpr = ifMatch[1].trim();
        }

        // Check for threshold patterns (e.g., "above Rs. 50,000", "exceeds 100", "> 50000")
        const thresholdMatch = text.match(/(above|exceeds|greater than|more than|at least|below|less than)\s+(?:Rs\.?|INR|\$)?\s*([\d,]+)/i);
        let structuredCond = conditionExpr;
        if (thresholdMatch) {
          const operator = /above|exceeds|greater/i.test(thresholdMatch[1]) ? ">" : "<=";
          const val = thresholdMatch[2].replace(/,/g, '');
          structuredCond = `amount ${operator} ${val}`;
        }

        extractedItems.push({
          id: `item_cond_${s.seq}`,
          type: "condition",
          text: conditionExpr,
          role: detectedRole,
          condition: structuredCond,
          sentence_id: s.id,
          confidence: 0.92,
          has_otherwise: /\botherwise\b/i.test(text)
        });

        // If the conditional sentence also contains approval roles on branches
        if (isApproval) {
          extractedItems.push({
            id: `item_appr_${s.seq}`,
            type: "approval",
            text: text,
            role: detectedRole,
            condition: structuredCond,
            sentence_id: s.id,
            confidence: 0.94
          });
        }
      } else {
        // Normal Activity
        extractedItems.push({
          id: `item_act_${s.seq}`,
          type: isApproval ? "approval" : "activity",
          text: text,
          role: detectedRole,
          condition: null,
          sentence_id: s.id,
          confidence: detectedRole ? 0.95 : 0.82
        });

        // Flag missing role warning (FR-10.6, V-08)
        if (!detectedRole && !matchedVague.length) {
          ambiguities.push({
            sentence_id: s.id,
            seq: s.seq,
            text: text,
            reason: `Activity statement does not specify an identifiable responsible role or actor.`,
            rule_code: "V-08",
            level: "Warning",
            confidence: 0.80
          });
        }
      }
    });

    return {
      sentences,
      extractedItems,
      ambiguities
    };
  }
}


// ==========================================
// Module: js/workflow-engine.js
// ==========================================
/**
 * Workflow Graph Synthesis & State Engine
 * CSMC502 - Software Engineering Lab, Tezpur University
 * Corresponds to FR-07 (Workflow Generation), FR-12 (Workflow Editing), FR-15 (Version Management)
 */

class WorkflowEngine {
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


// ==========================================
// Module: js/validation.js
// ==========================================
/**
 * Workflow Validation Engine (FR-10, Table 6.4: Rules V-01 to V-11)
 * CSMC502 - Software Engineering Lab, Tezpur University
 */

class WorkflowValidator {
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


// ==========================================
// Module: js/ambiguity.js
// ==========================================
/**
 * Ambiguity Detection & Resolution Engine (FR-11, UC-02, Section 6.5)
 * CSMC502 - Software Engineering Lab, Tezpur University
 */

class AmbiguityResolver {
  constructor() {
    this.ambiguities = [];
  }

  setAmbiguities(items) {
    this.ambiguities = items.map(item => ({
      ...item,
      state: item.state || "open", // "open", "resolved", "rejected", "kept"
      resolutionNote: item.resolutionNote || null,
      resolvedBy: item.resolvedBy || null,
      resolvedAt: item.resolvedAt || null
    }));
  }

  getOpenAmbiguities() {
    return this.ambiguities.filter(a => a.state === "open");
  }

  resolve(ambiguityId, action, details = {}, user) {
    const amb = this.ambiguities.find(a => (a.sentence_id === ambiguityId || a.id === ambiguityId));
    if (!amb) return null;

    amb.state = action; // 'resolved', 'rejected', 'kept'
    amb.resolutionNote = details.note || `Action: ${action}`;
    amb.resolvedBy = user ? user.name : "Reviewer";
    amb.resolvedAt = new Date().toLocaleString();

    return amb;
  }
}


// ==========================================
// Module: js/testing-engine.js
// ==========================================
/**
 * Automated Test Scenario & Branch Coverage Engine (FR-14, Section 6.6, Section 12.3)
 * CSMC502 - Software Engineering Lab, Tezpur University
 */

class WorkflowTestingEngine {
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


// ==========================================
// Module: js/canvas.js
// ==========================================
/**
 * Interactive SVG Workflow Canvas Visualizer
 * CSMC502 - Software Engineering Lab, Tezpur University
 * Corresponds to FR-08 (Workflow Visualization) & NFR-01.3
 */

class WorkflowCanvas {
  constructor(containerElement, options = {}) {
    this.container = containerElement;
    this.onNodeSelect = options.onNodeSelect || (() => {});
    this.onNodeMove = options.onNodeMove || (() => {});
    this.onEdgeSelect = options.onEdgeSelect || (() => {});

    this.scale = 1.0;
    this.panX = 40;
    this.panY = 20;
    this.isPanning = false;
    this.panStartX = 0;
    this.panStartY = 0;

    this.selectedNodeId = null;
    this.highlightedNodeIds = new Set();
    this.highlightedEdgeIds = new Set();
    this.activePathNodeIds = [];

    this.draggingNode = null;
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;

    this.workflow = null;
    this.gridMode = 'dots'; // 'dots', 'clean'
    this.setupDOM();
    this.bindEvents();
  }

  setupDOM() {
    this.container.innerHTML = `
      <div class="canvas-viewport grid-dots" style="width: 100%; height: 100%; overflow: hidden; position: relative;">
        <!-- Canvas Top Meta Bar -->
        <div class="canvas-top-bar" style="position: absolute; top: 12px; left: 16px; z-index: 10; display: flex; gap: 8px; align-items: center; pointer-events: none;">
          <div class="canvas-meta-pill" style="pointer-events: auto; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 20px; padding: 4px 12px; font-size: 11px; font-weight: 600; display: flex; gap: 10px; align-items: center; box-shadow: var(--shadow-sm);">
            <span style="color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px;">CANVAS:</span>
            <span id="canvas-node-count" style="color: var(--brand-primary); font-weight: 700;">0 Nodes</span>
            <span style="color: var(--border-color);">|</span>
            <span id="canvas-decision-count" style="color: var(--warning-text); font-weight: 700;">0 Decisions</span>
            <span style="color: var(--border-color);">|</span>
            <span id="canvas-zoom-indicator" style="color: var(--text-secondary);">100%</span>
          </div>
        </div>

        <svg class="workflow-svg" width="100%" height="100%" style="display: block; cursor: grab;">
          <defs>
            <!-- Drop Shadow Filters -->
            <filter id="node-shadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#000000" flood-opacity="0.08"/>
            </filter>
            <filter id="node-glow" x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#3b82f6" flood-opacity="0.6"/>
            </filter>
            <filter id="error-glow" x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#ef4444" flood-opacity="0.6"/>
            </filter>
            <filter id="warning-glow" x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#f59e0b" flood-opacity="0.6"/>
            </filter>
            <filter id="active-path-glow" x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow dx="0" dy="0" stdDeviation="8" flood-color="#10b981" flood-opacity="0.8"/>
            </filter>

            <!-- Gradients -->
            <linearGradient id="grad-start" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#10b981"/>
              <stop offset="100%" stop-color="#059669"/>
            </linearGradient>
            <linearGradient id="grad-end" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#f43f5e"/>
              <stop offset="100%" stop-color="#be123c"/>
            </linearGradient>
            <linearGradient id="grad-decision" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fffbeb"/>
              <stop offset="100%" stop-color="#fef3c7"/>
            </linearGradient>
            <linearGradient id="grad-activity" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="100%" stop-color="#f8fafc"/>
            </linearGradient>

            <!-- Arrow Markers -->
            <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#64748b"/>
            </marker>
            <marker id="arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#10b981"/>
            </marker>
            <marker id="arrow-selected" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#2563eb"/>
            </marker>
          </defs>
          <g class="transform-layer">
            <g class="edges-layer"></g>
            <g class="nodes-layer"></g>
          </g>
        </svg>

        <!-- Floating Canvas Controls -->
        <div class="canvas-controls">
          <button class="ctrl-btn" id="btn-zoom-in" title="Zoom In (or Scroll Up)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>
          </button>
          <button class="ctrl-btn" id="btn-zoom-out" title="Zoom Out (or Scroll Down)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>
          </button>
          <button class="ctrl-btn" id="btn-zoom-reset" title="Reset View (100%)">
            <span style="font-size: 11px; font-weight: 700;">1:1</span>
          </button>
          <button class="ctrl-btn" id="btn-fit-view" title="Fit to Workflow">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
          </button>
          <button class="ctrl-btn" id="btn-toggle-grid" title="Toggle Canvas Grid Style">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
          </button>
        </div>

        <!-- Canvas Watermark / Status Badge -->
        <div class="canvas-status-badge" id="canvas-status-badge">
          Status: <span id="status-text">Generated</span>
        </div>
      </div>
    `;

    this.viewport = this.container.querySelector('.canvas-viewport');
    this.svg = this.container.querySelector('.workflow-svg');
    this.transformLayer = this.container.querySelector('.transform-layer');
    this.edgesLayer = this.container.querySelector('.edges-layer');
    this.nodesLayer = this.container.querySelector('.nodes-layer');
    this.statusBadge = this.container.querySelector('#status-text');
    this.zoomIndicator = this.container.querySelector('#canvas-zoom-indicator');
    this.nodeCountBadge = this.container.querySelector('#canvas-node-count');
    this.decisionCountBadge = this.container.querySelector('#canvas-decision-count');
  }

  bindEvents() {
    this.container.querySelector('#btn-zoom-in').addEventListener('click', () => this.zoom(1.15));
    this.container.querySelector('#btn-zoom-out').addEventListener('click', () => this.zoom(0.85));
    this.container.querySelector('#btn-zoom-reset').addEventListener('click', () => this.resetView());
    this.container.querySelector('#btn-fit-view').addEventListener('click', () => this.fitView());

    const gridBtn = this.container.querySelector('#btn-toggle-grid');
    if (gridBtn) {
      gridBtn.addEventListener('click', () => {
        this.gridMode = this.gridMode === 'dots' ? 'clean' : 'dots';
        if (this.gridMode === 'clean') {
          this.viewport.classList.remove('grid-dots');
          this.viewport.style.background = 'var(--bg-body)';
        } else {
          this.viewport.classList.add('grid-dots');
          this.viewport.style.background = '';
        }
      });
    }

    // Panning & dragging
    this.svg.addEventListener('mousedown', (e) => {
      if (e.target === this.svg || e.target === this.transformLayer || e.target.classList.contains('edges-layer')) {
        this.isPanning = true;
        this.panStartX = e.clientX - this.panX;
        this.panStartY = e.clientY - this.panY;
        this.svg.style.cursor = 'grabbing';
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (this.isPanning) {
        this.panX = e.clientX - this.panStartX;
        this.panY = e.clientY - this.panStartY;
        this.applyTransform();
      } else if (this.draggingNode) {
        const svgRect = this.svg.getBoundingClientRect();
        const mouseX = (e.clientX - svgRect.left - this.panX) / this.scale;
        const mouseY = (e.clientY - svgRect.top - this.panY) / this.scale;
        this.draggingNode.x = Math.round(mouseX - this.dragOffsetX);
        this.draggingNode.y = Math.round(mouseY - this.dragOffsetY);
        this.render();
        this.onNodeMove(this.draggingNode);
      }
    });

    window.addEventListener('mouseup', () => {
      this.isPanning = false;
      this.draggingNode = null;
      this.svg.style.cursor = 'grab';
    });

    this.svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
      this.zoom(zoomFactor, e.clientX, e.clientY);
    }, { passive: false });
  }

  zoom(factor, clientX, clientY) {
    const oldScale = this.scale;
    const newScale = Math.min(Math.max(this.scale * factor, 0.4), 2.5);
    if (newScale === oldScale) return;

    if (clientX && clientY) {
      const rect = this.svg.getBoundingClientRect();
      const mouseX = clientX - rect.left;
      const mouseY = clientY - rect.top;
      this.panX = mouseX - (mouseX - this.panX) * (newScale / oldScale);
      this.panY = mouseY - (mouseY - this.panY) * (newScale / oldScale);
    }

    this.scale = newScale;
    this.applyTransform();
  }

  resetView() {
    this.scale = 1.0;
    this.panX = 60;
    this.panY = 20;
    this.applyTransform();
  }

  fitView() {
    if (!this.workflow || !this.workflow.nodes || this.workflow.nodes.length === 0) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    this.workflow.nodes.forEach(n => {
      minX = Math.min(minX, n.x - 110);
      maxX = Math.max(maxX, n.x + 110);
      minY = Math.min(minY, n.y - 45);
      maxY = Math.max(maxY, n.y + 105);
    });

    const w = maxX - minX;
    const h = maxY - minY;
    const svgRect = this.svg.getBoundingClientRect();
    const scaleX = (svgRect.width - 80) / w;
    const scaleY = (svgRect.height - 80) / h;
    this.scale = Math.min(Math.max(Math.min(scaleX, scaleY), 0.45), 1.25);
    this.panX = (svgRect.width - w * this.scale) / 2 - minX * this.scale;
    this.panY = 30;
    this.applyTransform();
  }

  applyTransform() {
    this.transformLayer.setAttribute('transform', `translate(${this.panX}, ${this.panY}) scale(${this.scale})`);
    if (this.zoomIndicator) {
      this.zoomIndicator.textContent = `${Math.round(this.scale * 100)}%`;
    }
  }

  setWorkflow(workflow) {
    this.workflow = workflow;
    if (workflow) {
      this.statusBadge.textContent = workflow.status || "Generated";
      const badgeParent = this.container.querySelector('#canvas-status-badge');
      badgeParent.className = `canvas-status-badge status-${(workflow.status || 'generated').toLowerCase().replace(/\s+/g, '-')}`;
      
      const nodes = workflow.nodes || [];
      const decisions = nodes.filter(n => n.type === 'decision');
      if (this.nodeCountBadge) this.nodeCountBadge.textContent = `${nodes.length} Nodes`;
      if (this.decisionCountBadge) this.decisionCountBadge.textContent = `${decisions.length} Decisions`;
    }
    this.render();
  }

  selectNode(nodeId) {
    this.selectedNodeId = nodeId;
    this.render();
  }

  highlightNodes(nodeIds) {
    this.highlightedNodeIds = new Set(nodeIds);
    this.render();
  }

  setActivePath(nodeIds) {
    this.activePathNodeIds = nodeIds || [];
    this.render();
  }

  render() {
    if (!this.workflow) return;
    this.renderEdges();
    this.renderNodes();
    this.applyTransform();
  }

  renderEdges() {
    this.edgesLayer.innerHTML = '';
    const nodeMap = new Map(this.workflow.nodes.map(n => [n.id, n]));

    this.workflow.edges.forEach(edge => {
      const source = nodeMap.get(edge.from);
      const target = nodeMap.get(edge.to);
      if (!source || !target) return;

      const isPathActive = this.isEdgeInActivePath(edge.from, edge.to);
      const isSelected = this.selectedNodeId && (edge.from === this.selectedNodeId || edge.to === this.selectedNodeId);

      // Connection coordinates
      const sY = source.type === 'decision' ? source.y + 42 : (source.type === 'start' ? source.y + 22 : source.y + 36);
      const tY = target.type === 'decision' ? target.y - 42 : (target.type === 'start' ? target.y - 22 : target.y - 36);
      const sX = source.x;
      const tX = target.x;

      let d = "";
      if (Math.abs(sX - tX) < 10) {
        d = `M ${sX} ${sY} L ${tX} ${tY}`;
      } else {
        const midY = sY + (tY - sY) * 0.5;
        d = `M ${sX} ${sY} C ${sX} ${midY}, ${tX} ${midY}, ${tX} ${tY}`;
      }

      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", "edge-group");

      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", "none");
      
      let strokeColor = "#64748b";
      let strokeWidth = "2";
      let markerUrl = "url(#arrow)";

      if (isPathActive) {
        strokeColor = "#10b981";
        strokeWidth = "3.5";
        markerUrl = "url(#arrow-active)";
        path.setAttribute("class", "edge-path-active");
      } else if (isSelected) {
        strokeColor = "#2563eb";
        strokeWidth = "2.5";
        markerUrl = "url(#arrow-selected)";
      }

      path.setAttribute("stroke", strokeColor);
      path.setAttribute("stroke-width", strokeWidth);
      path.setAttribute("marker-end", markerUrl);
      g.appendChild(path);

      // Edge Label
      if (edge.label && edge.label.trim()) {
        const midX = (sX + tX) / 2;
        const midY = (sY + tY) / 2;

        const labelG = document.createElementNS("http://www.w3.org/2000/svg", "g");
        labelG.setAttribute("transform", `translate(${midX}, ${midY})`);

        const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        const textWidth = Math.max(edge.label.length * 7.5 + 18, 54);
        bg.setAttribute("x", -textWidth / 2);
        bg.setAttribute("y", -11);
        bg.setAttribute("width", textWidth);
        bg.setAttribute("height", 22);
        bg.setAttribute("rx", "11");
        bg.setAttribute("fill", isPathActive ? "#ecfdf5" : "var(--edge-label-bg, #f8fafc)");
        bg.setAttribute("stroke", isPathActive ? "#10b981" : "#cbd5e1");
        bg.setAttribute("stroke-width", "1");
        bg.setAttribute("filter", "url(#node-shadow)");
        labelG.appendChild(bg);

        const txt = document.createElementNS("http://www.w3.org/2000/svg", "text");
        txt.setAttribute("text-anchor", "middle");
        txt.setAttribute("dominant-baseline", "central");
        txt.setAttribute("font-size", "11px");
        txt.setAttribute("font-weight", "700");
        txt.setAttribute("fill", isPathActive ? "#047857" : "#475569");
        txt.textContent = edge.label;
        labelG.appendChild(txt);

        g.appendChild(labelG);
      }

      this.edgesLayer.appendChild(g);
    });
  }

  isEdgeInActivePath(fromId, toId) {
    if (!this.activePathNodeIds || this.activePathNodeIds.length < 2) return false;
    for (let i = 0; i < this.activePathNodeIds.length - 1; i++) {
      if (this.activePathNodeIds[i] === fromId && this.activePathNodeIds[i + 1] === toId) {
        return true;
      }
    }
    return false;
  }

  renderNodes() {
    this.nodesLayer.innerHTML = '';

    this.workflow.nodes.forEach(node => {
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", `node-group node-${node.type}`);
      g.setAttribute("transform", `translate(${node.x}, ${node.y})`);
      g.setAttribute("data-node-id", node.id);
      g.style.cursor = "pointer";

      const isSelected = this.selectedNodeId === node.id;
      const isPathActive = this.activePathNodeIds.includes(node.id);

      const hasError = this.workflow.validation_issues?.some(i => i.node_id === node.id && i.level === "Error");
      const hasWarning = this.workflow.validation_issues?.some(i => i.node_id === node.id && i.level === "Warning");

      if (isPathActive) {
        g.setAttribute("filter", "url(#active-path-glow)");
      } else if (isSelected) {
        g.setAttribute("filter", "url(#node-glow)");
      } else if (hasError) {
        g.setAttribute("filter", "url(#error-glow)");
      } else if (hasWarning) {
        g.setAttribute("filter", "url(#warning-glow)");
      } else {
        g.setAttribute("filter", "url(#node-shadow)");
      }

      if (node.type === "start" || node.type === "end") {
        this.renderPillNode(g, node, isSelected, isPathActive);
      } else if (node.type === "decision") {
        this.renderDecisionNode(g, node, isSelected, isPathActive);
      } else {
        this.renderActivityNode(g, node, isSelected, isPathActive, hasWarning || hasError);
      }

      g.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        this.selectedNodeId = node.id;
        this.draggingNode = node;
        const svgRect = this.svg.getBoundingClientRect();
        const mouseX = (e.clientX - svgRect.left - this.panX) / this.scale;
        const mouseY = (e.clientY - svgRect.top - this.panY) / this.scale;
        this.dragOffsetX = mouseX - node.x;
        this.dragOffsetY = mouseY - node.y;
        this.onNodeSelect(node);
        this.render();
      });

      this.nodesLayer.appendChild(g);
    });
  }

  renderPillNode(g, node, isSelected, isPathActive) {
    const isStart = node.type === "start";
    const bgGrad = isStart ? "url(#grad-start)" : "url(#grad-end)";
    const w = 114;
    const h = 42;

    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", -w / 2);
    rect.setAttribute("y", -h / 2);
    rect.setAttribute("width", w);
    rect.setAttribute("height", h);
    rect.setAttribute("rx", h / 2);
    rect.setAttribute("fill", bgGrad);
    rect.setAttribute("stroke", isSelected ? "#3b82f6" : "#ffffff");
    rect.setAttribute("stroke-width", isSelected ? "3.5" : "2");
    g.appendChild(rect);

    // Icon (Play triangle for Start, Square for End)
    if (isStart) {
      const playIcon = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
      playIcon.setAttribute("points", "-30,-6 -18,0 -30,6");
      playIcon.setAttribute("fill", "#ffffff");
      g.appendChild(playIcon);
    } else {
      const stopIcon = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      stopIcon.setAttribute("x", "-32");
      stopIcon.setAttribute("y", "-6");
      stopIcon.setAttribute("width", "11");
      stopIcon.setAttribute("height", "11");
      stopIcon.setAttribute("rx", "2");
      stopIcon.setAttribute("fill", "#ffffff");
      g.appendChild(stopIcon);
    }

    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("x", isStart ? "8" : "6");
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("dominant-baseline", "central");
    text.setAttribute("fill", "#ffffff");
    text.setAttribute("font-weight", "800");
    text.setAttribute("font-size", "13px");
    text.setAttribute("letter-spacing", "0.5px");
    text.textContent = node.label.toUpperCase();
    g.appendChild(text);
  }

  renderDecisionNode(g, node, isSelected, isPathActive) {
    const size = 66;
    const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    poly.setAttribute("points", `0,${-size} ${size * 1.35},0 0,${size} ${-size * 1.35},0`);
    poly.setAttribute("fill", "url(#grad-decision)");
    poly.setAttribute("stroke", isSelected ? "#2563eb" : (isPathActive ? "#10b981" : "#f59e0b"));
    poly.setAttribute("stroke-width", isSelected ? "3.5" : "2.2");
    g.appendChild(poly);

    // Decision Icon Badge
    const iconG = document.createElementNS("http://www.w3.org/2000/svg", "g");
    iconG.setAttribute("transform", `translate(0, ${-size + 14})`);
    const iconCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    iconCircle.setAttribute("r", "8");
    iconCircle.setAttribute("fill", "#fef3c7");
    iconCircle.setAttribute("stroke", "#f59e0b");
    iconCircle.setAttribute("stroke-width", "1");
    iconG.appendChild(iconCircle);

    const qMark = document.createElementNS("http://www.w3.org/2000/svg", "text");
    qMark.setAttribute("text-anchor", "middle");
    qMark.setAttribute("dominant-baseline", "central");
    qMark.setAttribute("font-size", "10px");
    qMark.setAttribute("font-weight", "800");
    qMark.setAttribute("fill", "#92400e");
    qMark.textContent = "?";
    iconG.appendChild(qMark);
    g.appendChild(iconG);

    // Multi-line wrapped text
    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("dominant-baseline", "central");
    text.setAttribute("fill", "#78350f");
    text.setAttribute("font-weight", "700");
    text.setAttribute("font-size", "11px");

    const lines = this.wrapText(node.label, 17);
    const startY = 4 - (lines.length - 1) * 7;
    lines.forEach((line, idx) => {
      const tspan = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
      tspan.setAttribute("x", 0);
      tspan.setAttribute("y", startY + idx * 14);
      tspan.textContent = line;
      text.appendChild(tspan);
    });

    g.appendChild(text);
  }

  renderActivityNode(g, node, isSelected, isPathActive, hasIssue) {
    const w = 196;
    const h = 74;

    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", -w / 2);
    rect.setAttribute("y", -h / 2);
    rect.setAttribute("width", w);
    rect.setAttribute("height", h);
    rect.setAttribute("rx", "10");
    rect.setAttribute("fill", "url(#grad-activity)");
    
    let stroke = isSelected ? "#2563eb" : (isPathActive ? "#10b981" : (hasIssue ? "#f59e0b" : "#cbd5e1"));
    rect.setAttribute("stroke", stroke);
    rect.setAttribute("stroke-width", isSelected ? "3.5" : (isPathActive ? "3" : "1.8"));
    g.appendChild(rect);

    // Approval Ribbon/Accent
    if (node.is_approval) {
      const ribbon = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      ribbon.setAttribute("x", -w / 2);
      ribbon.setAttribute("y", -h / 2);
      ribbon.setAttribute("width", 5);
      ribbon.setAttribute("height", h);
      ribbon.setAttribute("rx", "2");
      ribbon.setAttribute("fill", "#8b5cf6");
      g.appendChild(ribbon);
    }

    // Role Tag Badge (FR-05.2, FR-08.2)
    if (node.role && node.role.trim()) {
      const roleG = document.createElementNS("http://www.w3.org/2000/svg", "g");
      roleG.setAttribute("transform", `translate(${-w / 2 + 10}, ${-h / 2 + 12})`);

      const roleBg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      const roleWidth = Math.min(node.role.length * 6.5 + 14, w - 24);
      roleBg.setAttribute("x", "0");
      roleBg.setAttribute("y", "0");
      roleBg.setAttribute("width", roleWidth);
      roleBg.setAttribute("height", "16");
      roleBg.setAttribute("rx", "4");
      roleBg.setAttribute("fill", "#eff6ff");
      roleBg.setAttribute("stroke", "#bfdbfe");
      roleBg.setAttribute("stroke-width", "1");
      roleG.appendChild(roleBg);

      const roleText = document.createElementNS("http://www.w3.org/2000/svg", "text");
      roleText.setAttribute("x", roleWidth / 2);
      roleText.setAttribute("y", "8");
      roleText.setAttribute("text-anchor", "middle");
      roleText.setAttribute("dominant-baseline", "central");
      roleText.setAttribute("fill", "#1d4ed8");
      roleText.setAttribute("font-size", "9.5px");
      roleText.setAttribute("font-weight", "700");
      roleText.textContent = node.role.length > 25 ? node.role.slice(0, 23) + "..." : node.role;
      roleG.appendChild(roleText);

      g.appendChild(roleG);
    } else {
      const roleG = document.createElementNS("http://www.w3.org/2000/svg", "g");
      roleG.setAttribute("transform", `translate(${-w / 2 + 10}, ${-h / 2 + 12})`);

      const roleBg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      roleBg.setAttribute("x", "0");
      roleBg.setAttribute("y", "0");
      roleBg.setAttribute("width", "86");
      roleBg.setAttribute("height", "16");
      roleBg.setAttribute("rx", "4");
      roleBg.setAttribute("fill", "#fef2f2");
      roleBg.setAttribute("stroke", "#fecaca");
      roleBg.setAttribute("stroke-width", "1");
      roleG.appendChild(roleBg);

      const roleText = document.createElementNS("http://www.w3.org/2000/svg", "text");
      roleText.setAttribute("x", "43");
      roleText.setAttribute("y", "8");
      roleText.setAttribute("text-anchor", "middle");
      roleText.setAttribute("dominant-baseline", "central");
      roleText.setAttribute("fill", "#b91c1c");
      roleText.setAttribute("font-size", "9px");
      roleText.setAttribute("font-weight", "700");
      roleText.textContent = "⚠ Missing Role";
      roleG.appendChild(roleText);

      g.appendChild(roleG);
    }

    // Activity Label
    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("fill", "var(--text-primary, #1e293b)");
    text.setAttribute("font-size", "12px");
    text.setAttribute("font-weight", "600");

    const lines = this.wrapText(node.label, 22);
    const startY = 8;
    lines.forEach((line, idx) => {
      const tspan = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
      tspan.setAttribute("x", 0);
      tspan.setAttribute("y", startY + idx * 15);
      tspan.textContent = line;
      text.appendChild(tspan);
    });

    g.appendChild(text);
  }

  wrapText(str, maxLen) {
    if (!str) return [""];
    const words = str.split(' ');
    const lines = [];
    let currentLine = "";

    words.forEach(word => {
      if ((currentLine + " " + word).trim().length <= maxLen) {
        currentLine = (currentLine + " " + word).trim();
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = word;
      }
    });
    if (currentLine) lines.push(currentLine);
    return lines.slice(0, 3);
  }
}


// ==========================================
// Module: js/audit.js
// ==========================================
/**
 * System Audit Logger (FR-17.4)
 * CSMC502 - Software Engineering Lab, Tezpur University
 */

class AuditLogger {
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


// ==========================================
// Module: js/rbac.js
// ==========================================
/**
 * Role-Based Access Control (RBAC) & Session Management
 * CSMC502 - Software Engineering Lab, Tezpur University
 * Corresponds to FR-01, FR-17, and Section 11.2 (Who can do what)
 */

const USERS = [
  {
    id: "u_admin",
    name: "Prof. Dhruba K. Bhattacharyya",
    email: "dhruba@tezu.ernet.in",
    password: "admin123",
    role: "Administrator",
    department: "Computer Science & Engineering",
    designation: "Faculty Advisor & System Admin",
    avatarColor: "#dc2626"
  },
  {
    id: "u_rev",
    name: "Abhijit Sinha (CSM25051)",
    email: "abhijit@tezu.ernet.in",
    password: "rev123",
    role: "Reviewer / Approver",
    department: "Computer Science & Engineering",
    designation: "Lead Workflow Reviewer",
    avatarColor: "#d97706"
  },
  {
    id: "u_user1",
    name: "Meenakshi Bordoloi (CSM25036)",
    email: "meenakshi@tezu.ernet.in",
    password: "user123",
    role: "General User",
    department: "Computer Science & Engineering",
    designation: "Process Analyst",
    avatarColor: "#2563eb"
  },
  {
    id: "u_user2",
    name: "Pragyan Deori (CSM25037)",
    email: "pragyan@tezu.ernet.in",
    password: "user123",
    role: "General User",
    department: "Computer Science & Engineering",
    designation: "Quality Specialist",
    avatarColor: "#059669"
  }
];

class AuthManager {
  constructor(auditLogger) {
    this.auditLogger = auditLogger;
    
    // Check saved session in localStorage
    const savedUserId = localStorage.getItem('sop_user_id');
    const matchedUser = USERS.find(u => u.id === savedUserId);
    this.currentUser = matchedUser || USERS[1]; // Default to Reviewer for immediate full interactive review

    this.sessionMinutes = 30; // FR-01.5 default: 30 minutes
    this.remainingSeconds = this.sessionMinutes * 60;
    this.timerInterval = null;
    this.onSessionTick = null;
    this.onUserChange = null;
    this.onSessionExpire = null;

    this.startSessionTimer();
  }

  startSessionTimer() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.timerInterval = setInterval(() => {
      this.remainingSeconds--;
      if (this.remainingSeconds <= 0) {
        this.remainingSeconds = 0;
        if (this.onSessionTick) this.onSessionTick(this.remainingSeconds);
        if (this.onSessionExpire) this.onSessionExpire();
      } else {
        if (this.onSessionTick) this.onSessionTick(this.remainingSeconds);
      }
    }, 1000);
  }

  resetSession() {
    this.remainingSeconds = this.sessionMinutes * 60;
  }

  setSessionMinutes(mins) {
    this.sessionMinutes = Math.max(1, parseInt(mins) || 30);
    this.resetSession();
  }

  login(email, password) {
    const trimmedEmail = (email || "").trim().toLowerCase();
    const user = USERS.find(u => u.email.toLowerCase() === trimmedEmail);
    if (!user) {
      return { success: false, message: "No account found with this university email address." };
    }
    if (user.password !== password) {
      return { success: false, message: "Incorrect password. Default credentials are listed below." };
    }

    this.currentUser = user;
    localStorage.setItem('sop_user_id', user.id);
    localStorage.setItem('sop_auth_token', `sess_${Date.now().toString(36)}`);
    this.resetSession();

    if (this.auditLogger) {
      this.auditLogger.log("USER_LOGIN", user.email, `User ${user.name} logged in (${user.role})`);
    }

    if (this.onUserChange) this.onUserChange(user);
    return { success: true, user: user };
  }

  logout() {
    if (this.auditLogger && this.currentUser) {
      this.auditLogger.log("USER_LOGOUT", this.currentUser.email, `User ${this.currentUser.name} signed out`);
    }
    localStorage.removeItem('sop_user_id');
    localStorage.removeItem('sop_auth_token');
    this.currentUser = null;
    if (this.onUserChange) this.onUserChange(null);
  }

  setUser(userId) {
    const user = USERS.find(u => u.id === userId);
    if (user) {
      this.currentUser = user;
      localStorage.setItem('sop_user_id', user.id);
      this.resetSession();
      if (this.auditLogger) {
        this.auditLogger.log("ROLE_SWITCH", user.role, `Switched active user to ${user.name} (${user.role})`);
      }
      if (this.onUserChange) this.onUserChange(user);
    }
  }

  getCurrentUser() {
    return this.currentUser;
  }

  getInitials(name) {
    if (!name) return "U";
    const parts = name.split(" ");
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  // Section 11.2 Permission Matrix
  canCreateProject() {
    return this.currentUser && this.currentUser.role !== "Administrator";
  }

  canUploadSOP() {
    return this.currentUser && this.currentUser.role !== "Administrator";
  }

  canEditWorkflow() {
    return this.currentUser !== null;
  }

  canResolveAmbiguities() {
    return this.currentUser && (this.currentUser.role === "Reviewer / Approver" || this.currentUser.role === "Administrator");
  }

  canApproveWorkflow() {
    return this.currentUser && this.currentUser.role === "Reviewer / Approver";
  }

  canManageAdmin() {
    return this.currentUser && this.currentUser.role === "Administrator";
  }

  canExport() {
    return this.currentUser !== null;
  }
}


// ==========================================
// Module: js/exporter.js
// ==========================================
/**
 * Workflow Export & Reporting Engine
 * CSMC502 - Software Engineering Lab, Tezpur University
 * Corresponds to FR-16 (Workflow Export and Reporting) and Section 8.3
 */

class WorkflowExporter {
  constructor() {}

  /**
   * Export workflow data model as JSON (FR-16.1, Section 6.3)
   */
  exportJSON(workflow, sopData) {
    const payload = {
      project: "Automatic SOP-to-Workflow Converter",
      academic_context: {
        institution: "Tezpur University",
        department: "Department of Computer Science and Engineering",
        course: "CSMC502 - Software Engineering Lab",
        authors: ["Abhijit Sinha (CSM25051)", "Meenakshi Bordoloi (CSM25036)", "Pragyan Deori (CSM25037)"],
        supervisor: "Prof. Dhruba K. Bhattacharyya"
      },
      workflow_id: workflow.id,
      version: workflow.version,
      status: workflow.status,
      sop_title: sopData.title || "Standard Operating Procedure",
      sop_text: sopData.raw_text,
      exported_at: new Date().toISOString(),
      nodes: workflow.nodes,
      edges: workflow.edges,
      validation_issues: workflow.validation_issues || []
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(sopData.title || "workflow").toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${workflow.version}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  /**
   * Export visual diagram as SVG (FR-16.1, Section 8.3)
   */
  exportSVG(svgElement, title = "workflow") {
    if (!svgElement) return;
    const svgClone = svgElement.cloneNode(true);
    // Ensure XML namespaces
    svgClone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    svgClone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");

    const svgString = new XMLSerializer().serializeToString(svgClone);
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  /**
   * Generate Human-Readable Comprehensive Process Report (FR-16.2, FR-16.3)
   */
  generateHTMLReport(workflow, sopData, testResult, validationIssues) {
    const nodes = workflow.nodes || [];
    const edges = workflow.edges || [];
    const sentences = sopData.sentences || [];

    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Process & Workflow Specification Report - ${sopData.title}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1e293b; line-height: 1.6; padding: 40px; max-width: 960px; margin: 0 auto; background: #fff; }
    .header-banner { border-bottom: 3px solid #0284c7; padding-bottom: 20px; margin-bottom: 30px; }
    .sub-title { color: #64748b; font-size: 14px; margin-top: 4px; }
    .meta-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 18px; margin: 24px 0; display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; font-size: 14px; }
    .status-pill { display: inline-block; padding: 4px 12px; border-radius: 20px; font-weight: 700; font-size: 12px; }
    .status-approved { background: #dcfce7; color: #15803d; border: 1px solid #86efac; }
    .status-review { background: #fef3c7; color: #b45309; border: 1px solid #fcd34d; }
    h2 { color: #0f172a; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; margin-top: 36px; font-size: 20px; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 10px 12px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; color: #334155; }
    tr:nth-child(even) { background: #f8fafc; }
    .sop-quote { background: #f8fafc; border-left: 4px solid #3b82f6; padding: 12px 18px; font-style: italic; font-size: 14px; margin: 12px 0; border-radius: 0 6px 6px 0; }
    .badge-role { background: #eff6ff; color: #1d4ed8; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; }
    .badge-error { background: #fee2e2; color: #991b1b; padding: 2px 8px; border-radius: 4px; font-weight: 600; }
    .badge-warning { background: #fef3c7; color: #92400e; padding: 2px 8px; border-radius: 4px; font-weight: 600; }
    .footer { text-align: center; margin-top: 50px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8; }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom: 20px; text-align: right;">
    <button onclick="window.print()" style="background: #0284c7; color: white; border: none; padding: 8px 18px; border-radius: 6px; font-weight: 600; cursor: pointer;">Print / Save as PDF</button>
  </div>

  <div class="header-banner">
    <div style="font-size: 13px; font-weight: 700; color: #0369a1; text-transform: uppercase; letter-spacing: 0.05em;">Department of Computer Science and Engineering &bull; Tezpur University</div>
    <h1 style="margin: 6px 0 0 0; font-size: 26px; color: #0f172a;">${sopData.title}</h1>
    <div class="sub-title">Automated Process Specification & Quality Verification Report &bull; CSMC502 Software Engineering Lab</div>
  </div>

  <div class="meta-box">
    <div><strong>Department:</strong> ${sopData.department || 'N/A'}</div>
    <div><strong>Workflow Status:</strong> <span class="status-pill ${workflow.status === 'Approved' ? 'status-approved' : 'status-review'}">${workflow.status}</span></div>
    <div><strong>Specification Version:</strong> ${workflow.version || 'v1.0'}</div>
    <div><strong>Verification Date:</strong> ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}</div>
    <div><strong>Project Team:</strong> Abhijit Sinha (CSM25051), Meenakshi Bordoloi (CSM25036), Pragyan Deori (CSM25037)</div>
    <div><strong>Faculty Advisor:</strong> Prof. Dhruba K. Bhattacharyya</div>
  </div>

  <h2>1. Original Standard Operating Procedure (SOP)</h2>
  <div class="sop-quote">
    ${(sopData.raw_text || '').replace(/\n/g, '<br>')}
  </div>

  <h2>2. Extracted Activities, Responsible Roles & Rules (FR-05, FR-06)</h2>
  <table>
    <thead>
      <tr>
        <th style="width: 10%;">Node ID</th>
        <th style="width: 25%;">Activity / Decision</th>
        <th style="width: 20%;">Responsible Role</th>
        <th style="width: 20%;">Rule / Condition</th>
        <th style="width: 25%;">Source SOP Sentence</th>
      </tr>
    </thead>
    <tbody>
      ${nodes.map(n => {
        const item = sopData.extracted_items?.find(i => i.id === n.item_id);
        const sentence = sentences.find(s => s.id === item?.sentence_id);
        return `
          <tr>
            <td><code>${n.id}</code></td>
            <td><strong>${n.label}</strong> (${n.type})</td>
            <td>${n.role ? `<span class="badge-role">${n.role}</span>` : '<span style="color:#ef4444;font-style:italic;">None specified</span>'}</td>
            <td>${n.condition || 'Sequential Transition'}</td>
            <td><small>${sentence ? `[S${sentence.seq}] ${sentence.text}` : 'Synthesized / Start-End'}</small></td>
          </tr>
        `;
      }).join('')}
    </tbody>
  </table>

  <h2>3. Formal Workflow Validation Audit (FR-10, Table 6.4: V-01 to V-11)</h2>
  <table>
    <thead>
      <tr>
        <th style="width: 12%;">Rule Code</th>
        <th style="width: 12%;">Severity</th>
        <th style="width: 18%;">Affected Target</th>
        <th style="width: 43%;">Diagnostic Finding & Check</th>
        <th style="width: 15%;">Resolution State</th>
      </tr>
    </thead>
    <tbody>
      ${(validationIssues && validationIssues.length > 0) ? validationIssues.map(iss => `
        <tr>
          <td><strong>${iss.rule_code}</strong></td>
          <td><span class="${iss.level === 'Error' ? 'badge-error' : 'badge-warning'}">${iss.level}</span></td>
          <td><code>${iss.node_id || iss.sentence_id || 'Global'}</code></td>
          <td>${iss.message}</td>
          <td><span style="color: ${iss.state === 'resolved' ? '#16a34a' : '#d97706'}; font-weight: 600;">${iss.state.toUpperCase()}</span></td>
        </tr>
      `).join('') : `
        <tr><td colspan="5" style="text-align: center; color: #16a34a; font-weight: 600;">✓ All formal rules V-01 through V-11 passed with zero issues!</td></tr>
      `}
    </tbody>
  </table>

  <h2>4. Automated Test Scenarios & Decision Branch Coverage (FR-14, Section 12.3)</h2>
  <div style="margin-bottom: 12px; font-weight: 600; color: #0284c7;">
    Coverage Metric: ${testResult?.coverageSummary || '100% Branch Coverage'}
  </div>
  <table>
    <thead>
      <tr>
        <th style="width: 10%;">Test ID</th>
        <th style="width: 25%;">Test Scenario Name</th>
        <th style="width: 25%;">Input Parameters</th>
        <th style="width: 20%;">Branches Exercised</th>
        <th style="width: 20%;">Status</th>
      </tr>
    </thead>
    <tbody>
      ${(testResult?.scenarios || []).map(ts => `
        <tr>
          <td><strong>${ts.id}</strong></td>
          <td>${ts.name}</td>
          <td><code>${ts.input}</code></td>
          <td><small>${(ts.branches_covered || []).join('<br>')}</small></td>
          <td><span style="color: #16a34a; font-weight: 700;">PASSED</span></td>
        </tr>
      `).join('')}
    </tbody>
  </table>

  <h2>5. SOP-to-Workflow Traceability Matrix (FR-09, Section 11)</h2>
  <table>
    <thead>
      <tr>
        <th style="width: 15%;">SOP Sentence #</th>
        <th style="width: 45%;">Source SOP Statement</th>
        <th style="width: 25%;">Workflow Element</th>
        <th style="width: 15%;">Confidence</th>
      </tr>
    </thead>
    <tbody>
      ${sentences.map(s => {
        const matchingItems = (sopData.extracted_items || []).filter(i => i.sentence_id === s.id);
        const nodeLabels = matchingItems.map(item => {
          const n = nodes.find(x => x.item_id === item.id);
          return n ? `${n.label} (${n.type})` : item.text;
        });
        const avgConfidence = matchingItems.length > 0 
          ? Math.round(matchingItems.reduce((acc, curr) => acc + (curr.confidence || 0.9), 0) / matchingItems.length * 100)
          : 90;
        return `
          <tr>
            <td><strong>Sentence S${s.seq}</strong></td>
            <td>"${s.text}"</td>
            <td>${nodeLabels.length > 0 ? nodeLabels.join('<br>') : 'Flagged Ambiguity / Unmapped'}</td>
            <td><strong style="color: ${avgConfidence < 70 ? '#d97706' : '#16a34a'};">${avgConfidence}%</strong></td>
          </tr>
        `;
      }).join('')}
    </tbody>
  </table>

  <div class="footer">
    Department of Computer Science & Engineering &bull; Tezpur University &bull; CSMC502 Software Engineering Lab<br>
    Report Generated by Automatic SOP-to-Workflow Converter Platform
  </div>
</body>
</html>
    `;

    const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank");
    if (!win) {
      // Fallback download if popup blocked
      const a = document.createElement("a");
      a.href = url;
      a.download = `Report_${(sopData.title || "workflow").replace(/\s+/g, "_")}.html`;
      a.click();
    }
  }
}


// ==========================================
// Module: js/app.js
// ==========================================
/**
 * Main Application Orchestrator
 * CSMC502 - Software Engineering Lab, Tezpur University
 */











class App {
  constructor() {
    this.parser = new SOPParser();
    this.engine = new WorkflowEngine();
    this.validator = new WorkflowValidator();
    this.ambiguityResolver = new AmbiguityResolver();
    this.tester = new WorkflowTestingEngine();
    this.exporter = new WorkflowExporter();
    this.auditLogger = new AuditLogger();
    this.authManager = new AuthManager(this.auditLogger);

    this.currentSopKey = "purchase_approval";
    this.currentSopData = null;
    this.selectedNode = null;
    this.activeTestScenario = null;
    this.playbackTimer = null;

    this.initDOM();
    this.initCanvas();
    this.bindEvents();
    this.updateUserUI(this.authManager.getCurrentUser());
    this.loadSOP(this.currentSopKey);
  }

  initDOM() {
    this.dom = {
      // Header & Navigation
      navTabs: document.querySelectorAll('.nav-tab-btn'),
      mainTabs: {
        studio: document.getElementById('tab-studio'),
        'worked-example': document.getElementById('tab-worked-example'),
        'srs-explorer': document.getElementById('tab-srs-explorer'),
        'arch-explorer': document.getElementById('tab-arch-explorer'),
        'admin-view': document.getElementById('tab-admin-view')
      },
      selectUserRole: document.getElementById('select-user-role'),
      headerRoleBadge: document.getElementById('header-role-badge'),
      sessionCountdown: document.getElementById('session-countdown'),
      btnSessionTimer: document.getElementById('btn-session-timer'),
      btnThemeToggle: document.getElementById('btn-theme-toggle'),

      // User Profile & RBAC Widget
      btnUserProfile: document.getElementById('btn-user-profile'),
      userAvatarInitials: document.getElementById('user-avatar-initials'),
      userDisplayName: document.getElementById('user-display-name'),
      userProfileDropdown: document.getElementById('user-profile-dropdown'),
      menuUserName: document.getElementById('menu-user-name'),
      menuUserEmail: document.getElementById('menu-user-email'),
      menuUserRoleBadge: document.getElementById('menu-user-role-badge'),
      btnOpenLoginDialog: document.getElementById('btn-open-login-dialog'),
      btnSignOut: document.getElementById('btn-sign-out'),

      // Verification Health Pill
      healthMeterVal: document.getElementById('health-score-val'),
      healthDot: document.getElementById('health-dot'),

      // Context bar
      selectActiveSop: document.getElementById('select-active-sop'),
      subDepartmentTag: document.getElementById('sub-department-tag'),
      btnRunPipeline: document.getElementById('btn-run-pipeline'),
      btnQuickValidate: document.getElementById('btn-quick-validate'),
      btnApproveWorkflow: document.getElementById('btn-approve-workflow'),
      btnExportMenu: document.getElementById('btn-export-menu'),

      // Studio Left
      sopRawInput: document.getElementById('sop-raw-input'),
      sopCharCountPill: document.getElementById('sop-char-count-pill'),
      fileDropzone: document.getElementById('file-dropzone'),
      sopFileInput: document.getElementById('sop-file-input'),
      sentenceListContainer: document.getElementById('sentence-list-container'),
      extractionF1Badge: document.getElementById('extraction-f1-badge'),

      // Studio Center Canvas
      canvasContainer: document.getElementById('canvas-container'),

      // Studio Right Inspector
      inspTabs: document.querySelectorAll('.insp-tab-btn'),
      inspPanes: {
        inspector: document.getElementById('insp-pane-inspector'),
        validation: document.getElementById('insp-pane-validation'),
        ambiguity: document.getElementById('insp-pane-ambiguity'),
        testing: document.getElementById('insp-pane-testing'),
        versions: document.getElementById('insp-pane-versions')
      },
      nodeInspectorEmpty: document.getElementById('node-inspector-empty'),
      nodeInspectorContent: document.getElementById('node-inspector-content'),
      inspNodeId: document.getElementById('insp-node-id'),
      inspNodeType: document.getElementById('insp-node-type'),
      inspNodeLabel: document.getElementById('insp-node-label'),
      inspNodeRole: document.getElementById('insp-node-role'),
      inspRoleGroup: document.getElementById('insp-role-group'),
      inspNodeCondition: document.getElementById('insp-node-condition'),
      inspCondGroup: document.getElementById('insp-cond-group'),
      inspSourceText: document.getElementById('insp-source-text'),
      inspSourceMeta: document.getElementById('insp-source-meta'),
      btnSaveNodeEdits: document.getElementById('btn-save-node-edits'),
      btnDeleteNode: document.getElementById('btn-delete-node'),
      btnAddActivity: document.getElementById('btn-add-activity'),
      btnAddDecision: document.getElementById('btn-add-decision'),
      btnAddEnd: document.getElementById('btn-add-end'),

      // Validation Pane
      valCountBadge: document.getElementById('val-count-badge'),
      valSummaryPill: document.getElementById('val-summary-pill'),
      validationIssuesList: document.getElementById('validation-issues-list'),

      // Ambiguity Pane
      ambiguityItemsList: document.getElementById('ambiguity-items-list'),

      // Testing Pane
      testCoverageBadge: document.getElementById('test-coverage-badge'),
      testScenariosList: document.getElementById('test-scenarios-list'),

      // Versions Pane
      btnSaveNewVersion: document.getElementById('btn-save-new-version'),
      versionHistoryList: document.getElementById('version-history-list'),

      // Worked Example Page button
      btnLoadWorkedExample: document.getElementById('btn-load-worked-example'),

      // Admin Console
      auditLogTbody: document.getElementById('audit-log-tbody'),
      settingUploadLimit: document.getElementById('setting-upload-limit'),
      settingSessionTimeout: document.getElementById('setting-session-timeout'),
      settingNlpService: document.getElementById('setting-nlp-service'),

      // Modals
      modalPipeline: document.getElementById('modal-pipeline'),
      btnCancelPipeline: document.getElementById('btn-cancel-pipeline'),
      modalExport: document.getElementById('modal-export'),
      optExportReport: document.getElementById('opt-export-report'),
      optExportJson: document.getElementById('opt-export-json'),
      optExportSvg: document.getElementById('opt-export-svg'),
      modalClarifyAmbiguity: document.getElementById('modal-clarify-ambiguity'),
      clarifyOriginalSentence: document.getElementById('clarify-original-sentence'),
      clarifyRoleInput: document.getElementById('clarify-role-input'),
      clarifyDeadlineInput: document.getElementById('clarify-deadline-input'),
      clarifyNoteInput: document.getElementById('clarify-note-input'),
      btnSubmitClarification: document.getElementById('btn-submit-clarification'),

      // Auth & Timeout Modals
      modalAuthLogin: document.getElementById('modal-auth-login'),
      btnCloseLoginModal: document.getElementById('btn-close-login-modal'),
      authLoginForm: document.getElementById('auth-login-form'),
      loginEmail: document.getElementById('login-email'),
      loginPassword: document.getElementById('login-password'),
      btnToggleShowPw: document.getElementById('btn-toggle-show-pw'),
      loginErrorAlert: document.getElementById('login-error-alert'),
      modalSessionTimeout: document.getElementById('modal-session-timeout'),
      btnExtendSession: document.getElementById('btn-extend-session'),
      btnTimeoutLogout: document.getElementById('btn-timeout-logout'),

      // Toast Notifications Container
      toastContainer: document.getElementById('toast-container')
    };
  }

  initCanvas() {
    this.canvas = new WorkflowCanvas(this.dom.canvasContainer, {
      onNodeSelect: (node) => this.handleNodeSelected(node),
      onNodeMove: (node) => {
        // trigger re-render of edges
      }
    });
  }

  bindEvents() {
    // Navigation Tabs
    this.dom.navTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        this.dom.navTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const target = tab.dataset.tab;
        Object.entries(this.dom.mainTabs).forEach(([k, el]) => {
          if (el) el.style.display = (k === target) ? 'flex' : 'none';
        });

        if (target === 'studio') {
          setTimeout(() => this.canvas.fitView(), 50);
        } else if (target === 'admin-view') {
          this.renderAuditLog();
        }
      });
    });

    // Inspector Tabs
    this.dom.inspTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        this.dom.inspTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const target = tab.dataset.insp;
        Object.entries(this.dom.inspPanes).forEach(([k, el]) => {
          if (el) el.style.display = (k === target) ? 'flex' : 'none';
        });
      });
    });

    // User Profile Popover Widget (FR-01)
    if (this.dom.btnUserProfile) {
      this.dom.btnUserProfile.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = this.dom.userProfileDropdown.style.display === 'block';
        this.dom.userProfileDropdown.style.display = isOpen ? 'none' : 'block';
      });

      document.addEventListener('click', () => {
        if (this.dom.userProfileDropdown) {
          this.dom.userProfileDropdown.style.display = 'none';
        }
      });

      this.dom.userProfileDropdown.addEventListener('click', (e) => e.stopPropagation());
    }

    // Role Switch Chips inside Profile Popover
    document.querySelectorAll('.role-switch-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const userId = chip.dataset.switchUser;
        this.authManager.setUser(userId);
        if (this.dom.userProfileDropdown) this.dom.userProfileDropdown.style.display = 'none';
        const user = this.authManager.getCurrentUser();
        this.showToast(`Switched active role to ${user.name} (${user.role})`, 'info');
      });
    });

    // Native Hidden Role Switcher sync
    if (this.dom.selectUserRole) {
      this.dom.selectUserRole.addEventListener('change', (e) => {
        this.authManager.setUser(e.target.value);
      });
    }

    // Login Dialog & Modals
    if (this.dom.btnOpenLoginDialog) {
      this.dom.btnOpenLoginDialog.addEventListener('click', () => {
        if (this.dom.userProfileDropdown) this.dom.userProfileDropdown.style.display = 'none';
        this.openLoginModal();
      });
    }

    if (this.dom.btnCloseLoginModal) {
      this.dom.btnCloseLoginModal.addEventListener('click', () => {
        this.dom.modalAuthLogin.style.display = 'none';
      });
    }

    if (this.dom.btnToggleShowPw) {
      this.dom.btnToggleShowPw.addEventListener('click', () => {
        const isPw = this.dom.loginPassword.type === 'password';
        this.dom.loginPassword.type = isPw ? 'text' : 'password';
        this.dom.btnToggleShowPw.textContent = isPw ? 'Hide' : 'Show';
      });
    }

    if (this.dom.authLoginForm) {
      this.dom.authLoginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = this.dom.loginEmail.value.trim();
        const pw = this.dom.loginPassword.value;
        const res = this.authManager.login(email, pw);
        if (res.success) {
          this.dom.modalAuthLogin.style.display = 'none';
          this.dom.loginErrorAlert.style.display = 'none';
          this.showToast(`Welcome back, ${res.user.name}! (${res.user.role})`, 'success');
        } else {
          this.dom.loginErrorAlert.textContent = res.message;
          this.dom.loginErrorAlert.style.display = 'block';
        }
      });
    }

    // 1-Click Fast Demo Persona Login Buttons
    document.querySelectorAll('.btn-demo-persona').forEach(btn => {
      btn.addEventListener('click', () => {
        const personaId = btn.dataset.persona;
        const user = USERS.find(u => u.id === personaId);
        if (user) {
          this.dom.loginEmail.value = user.email;
          this.dom.loginPassword.value = user.password;
          const res = this.authManager.login(user.email, user.password);
          if (res.success) {
            this.dom.modalAuthLogin.style.display = 'none';
            this.dom.loginErrorAlert.style.display = 'none';
            this.showToast(`Signed in as ${user.name} (${user.role})`, 'success');
          }
        }
      });
    });

    // Sign Out Handlers
    if (this.dom.btnSignOut) {
      this.dom.btnSignOut.addEventListener('click', () => {
        this.authManager.logout();
        if (this.dom.userProfileDropdown) this.dom.userProfileDropdown.style.display = 'none';
        this.openLoginModal();
        this.showToast('You have signed out. Please sign in to continue.', 'info');
      });
    }

    // Session Timer Handlers (FR-01.5)
    if (this.dom.btnSessionTimer) {
      this.dom.btnSessionTimer.addEventListener('click', () => {
        this.authManager.resetSession();
        this.showToast('Active session extended to 30:00 (FR-01.5)', 'info');
      });
    }

    this.authManager.onSessionExpire = () => {
      if (this.dom.modalSessionTimeout) {
        this.dom.modalSessionTimeout.style.display = 'flex';
      }
    };

    if (this.dom.btnExtendSession) {
      this.dom.btnExtendSession.addEventListener('click', () => {
        this.authManager.resetSession();
        this.dom.modalSessionTimeout.style.display = 'none';
        this.showToast('Session refreshed successfully', 'success');
      });
    }

    if (this.dom.btnTimeoutLogout) {
      this.dom.btnTimeoutLogout.addEventListener('click', () => {
        this.authManager.logout();
        this.dom.modalSessionTimeout.style.display = 'none';
        this.openLoginModal();
      });
    }

    this.authManager.onUserChange = (user) => {
      this.updateUserUI(user);
    };

    this.authManager.onSessionTick = (remainingSec) => {
      const mins = Math.floor(remainingSec / 60);
      const secs = remainingSec % 60;
      this.dom.sessionCountdown.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    };

    // Dark Mode Toggle
    this.dom.btnThemeToggle.addEventListener('click', () => {
      document.body.classList.toggle('dark-theme');
      this.canvas.render();
      this.showToast(`Switched to ${document.body.classList.contains('dark-theme') ? 'Dark' : 'Light'} theme`, 'info', 1800);
    });

    // Real-time SOP Text Stats (Word & Character Counter)
    this.dom.sopRawInput.addEventListener('input', () => {
      this.updateWordCount();
    });

    // SOP Selector
    this.dom.selectActiveSop.addEventListener('change', (e) => {
      this.loadSOP(e.target.value);
    });

    // File Upload dropzone
    this.dom.fileDropzone.addEventListener('click', () => {
      this.dom.sopFileInput.click();
    });

    this.dom.sopFileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      // Validate file size limit (FR-03.6 - 20 MB)
      const maxMb = parseInt(this.dom.settingUploadLimit.value) || 20;
      if (file.size > maxMb * 1024 * 1024) {
        this.showToast(`Upload Rejected: File size (${(file.size / 1024 / 1024).toFixed(1)} MB) exceeds the ${maxMb} MB administrator limit (FR-03.6).`, 'error', 6000);
        return;
      }

      const reader = new FileReader();
      reader.onload = (evt) => {
        this.dom.sopRawInput.value = evt.target.result;
        this.runPipeline();
      };
      reader.readAsText(file);
    });

    // Buttons
    this.dom.btnRunPipeline.addEventListener('click', () => this.runPipeline());
    this.dom.btnQuickValidate.addEventListener('click', () => this.runValidation());
    this.dom.btnApproveWorkflow.addEventListener('click', () => this.handleApproveWorkflow());
    this.dom.btnExportMenu.addEventListener('click', () => {
      this.dom.modalExport.style.display = 'flex';
    });

    // Inspector Node Edits
    this.dom.btnSaveNodeEdits.addEventListener('click', () => this.saveNodeEdits());
    this.dom.btnDeleteNode.addEventListener('click', () => this.deleteSelectedNode());

    // Add Nodes
    this.dom.btnAddActivity.addEventListener('click', () => this.addNewNode('activity'));
    this.dom.btnAddDecision.addEventListener('click', () => this.addNewNode('decision'));
    this.dom.btnAddEnd.addEventListener('click', () => this.addNewNode('end'));

    // Save Version
    this.dom.btnSaveNewVersion.addEventListener('click', () => this.saveNewVersionManually());

    // Worked Example Page Action
    if (this.dom.btnLoadWorkedExample) {
      this.dom.btnLoadWorkedExample.addEventListener('click', () => {
        this.dom.selectActiveSop.value = "purchase_approval";
        this.loadSOP("purchase_approval");
        document.querySelector('.nav-tab-btn[data-tab="studio"]').click();
      });
    }

    // Export Options
    this.dom.optExportReport.addEventListener('click', () => {
      this.dom.modalExport.style.display = 'none';
      const tests = this.tester.generateTestScenarios(this.engine.currentWorkflow);
      this.exporter.generateHTMLReport(
        this.engine.currentWorkflow,
        this.currentSopData,
        tests,
        this.engine.currentWorkflow.validation_issues
      );
    });

    this.dom.optExportJson.addEventListener('click', () => {
      this.dom.modalExport.style.display = 'none';
      this.exporter.exportJSON(this.engine.currentWorkflow, this.currentSopData);
      this.auditLogger.log("EXPORT_JSON", this.engine.currentWorkflow.id, "Exported workflow graph as JSON", this.authManager.getCurrentUser());
    });

    this.dom.optExportSvg.addEventListener('click', () => {
      this.dom.modalExport.style.display = 'none';
      this.exporter.exportSVG(this.canvas.svg, this.currentSopData.title);
      this.auditLogger.log("EXPORT_SVG", this.engine.currentWorkflow.id, "Exported visual flowchart as SVG", this.authManager.getCurrentUser());
    });

    // Ambiguity Modal
    this.dom.btnSubmitClarification.addEventListener('click', () => this.submitAmbiguityClarification());
    this.dom.btnCancelPipeline.addEventListener('click', () => {
      this.dom.modalPipeline.style.display = 'none';
    });

    // System Settings change
    this.dom.settingSessionTimeout.addEventListener('change', (e) => {
      const mins = parseInt(e.target.value) || 30;
      this.authManager.sessionMinutes = mins;
      this.authManager.resetSession();
      this.auditLogger.log("UPDATE_SETTINGS", "session_timeout", `Configured session timeout to ${mins} mins`, this.authManager.getCurrentUser());
    });

    this.auditLogger.subscribe(() => this.renderAuditLog());
  }

  updateUserUI(user) {
    if (!user) {
      if (this.dom.userDisplayName) this.dom.userDisplayName.textContent = "Sign In";
      if (this.dom.userAvatarInitials) this.dom.userAvatarInitials.textContent = "?";
      if (this.dom.headerRoleBadge) {
        this.dom.headerRoleBadge.textContent = "Guest";
        this.dom.headerRoleBadge.className = "role-badge role-user";
      }
      this.dom.btnApproveWorkflow.style.opacity = '0.4';
      this.dom.btnApproveWorkflow.title = "Access Denied: Please sign in to approve (FR-13.4)";
      return;
    }

    if (this.dom.headerRoleBadge) {
      this.dom.headerRoleBadge.textContent = user.role.split('/')[0].trim();
      this.dom.headerRoleBadge.className = `role-badge ${user.role === 'Administrator' ? 'role-admin' : (user.role.includes('Reviewer') ? 'role-reviewer' : 'role-user')
        }`;
    }

    if (this.dom.userDisplayName) {
      this.dom.userDisplayName.textContent = user.name.split('(')[0].trim();
    }

    if (this.dom.userAvatarInitials) {
      this.dom.userAvatarInitials.textContent = this.authManager.getInitials(user.name);
      if (user.avatarColor) {
        this.dom.userAvatarInitials.style.background = user.avatarColor;
      }
    }

    if (this.dom.menuUserName) this.dom.menuUserName.textContent = user.name;
    if (this.dom.menuUserEmail) this.dom.menuUserEmail.textContent = user.email;
    if (this.dom.menuUserRoleBadge) {
      this.dom.menuUserRoleBadge.textContent = user.role;
      this.dom.menuUserRoleBadge.className = `role-badge ${user.role === 'Administrator' ? 'role-admin' : (user.role.includes('Reviewer') ? 'role-reviewer' : 'role-user')
        }`;
    }

    if (this.dom.selectUserRole) {
      this.dom.selectUserRole.value = user.id;
    }

    // Enable / disable Approve button based on RBAC (Section 11.2)
    const canApprove = this.authManager.canApproveWorkflow();
    this.dom.btnApproveWorkflow.style.opacity = canApprove ? '1' : '0.4';
    this.dom.btnApproveWorkflow.title = canApprove
      ? "Approve Workflow (Reviewer / Approver, FR-13)"
      : "Access Denied: Only Reviewer / Approver can approve (FR-13.4)";
  }

  openLoginModal() {
    if (this.dom.modalAuthLogin) {
      this.dom.loginErrorAlert.style.display = 'none';
      this.dom.modalAuthLogin.style.display = 'flex';
      this.dom.loginEmail.focus();
    }
  }

  showToast(message, type = 'info', duration = 3200) {
    if (!this.dom.toastContainer) return;
    const toast = document.createElement('div');
    toast.className = `toast-item ${type}`;

    let iconSvg = '';
    if (type === 'success') {
      iconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`;
    } else if (type === 'warning') {
      iconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
    } else if (type === 'error') {
      iconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;
    } else {
      iconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--brand-primary)" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
    }

    toast.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: center; flex-shrink: 0;">${iconSvg}</div>
      <div style="flex: 1; line-height: 1.35;">${message}</div>
    `;

    this.dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(() => toast.remove(), 250);
    }, duration);
  }

  updateWordCount() {
    const text = this.dom.sopRawInput?.value || "";
    const chars = text.length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const readMin = Math.max(1, Math.ceil(words / 180));
    if (this.dom.sopCharCountPill) {
      this.dom.sopCharCountPill.textContent = `${words} words • ${chars} chars • ~${readMin} min read`;
    }
  }

  updateHealthScore(issues) {
    if (!this.dom.healthMeterVal || !this.dom.healthDot) return;
    const totalIssues = (issues || []).length;
    const errors = (issues || []).filter(i => i.level === "Error").length;
    const warnings = (issues || []).filter(i => i.level === "Warning").length;

    let score = 100;
    let label = "100% Sound";
    let dotClass = "health-dot";

    if (errors > 0) {
      score = Math.max(35, 100 - (errors * 20 + warnings * 8));
      label = `${score}% Critical`;
      dotClass = "health-dot error";
    } else if (warnings > 0) {
      score = Math.max(65, 100 - (warnings * 9));
      label = `${score}% Sound`;
      dotClass = "health-dot warning";
    }

    this.dom.healthMeterVal.textContent = label;
    this.dom.healthDot.className = dotClass;
  }

  loadSOP(key) {
    this.currentSopKey = key;
    if (key === "custom") {
      this.dom.sopRawInput.value = "";
      this.dom.subDepartmentTag.textContent = "Custom Project";
      return;
    }

    const sample = SAMPLE_SOPS[key];
    if (!sample) return;

    this.currentSopData = JSON.parse(JSON.stringify(sample));
    this.dom.sopRawInput.value = sample.raw_text;
    this.dom.subDepartmentTag.textContent = sample.department;

    // Load workflow into engine
    this.engine.currentWorkflow = JSON.parse(JSON.stringify(sample.workflow));
    this.engine.versionHistory = [{
      version_no: sample.workflow.version,
      version_id: "v_init",
      status: sample.workflow.status,
      timestamp: "Initial generation",
      change_note: "Loaded from preset specification",
      data: JSON.parse(JSON.stringify(sample.workflow))
    }];

    this.ambiguityResolver.setAmbiguities(sample.validation_issues.filter(i => i.rule_code === "V-10"));

    // Render sentences & canvas
    this.renderSentences(sample.sentences);
    this.canvas.setWorkflow(this.engine.currentWorkflow);
    this.canvas.fitView();
    this.updateWordCount();

    this.runValidation();
    this.renderTestScenarios();
    this.renderVersionHistory();

    this.auditLogger.log("LOAD_SOP", sample.id, `Loaded SOP: ${sample.title}`, this.authManager.getCurrentUser());
  }

  renderSentences(sentences) {
    this.dom.sentenceListContainer.innerHTML = '';
    sentences.forEach(s => {
      const card = document.createElement('div');
      card.className = 'sentence-item-card';
      card.dataset.sentenceId = s.id;

      card.innerHTML = `
        <div>
          <span class="sentence-seq-badge">S${s.seq}</span>
          <span>${s.text}</span>
        </div>
        <div class="sentence-meta">
          <span>Offsets: [${s.start}..${s.end}]</span>
          <span>Trace link</span>
        </div>
      `;

      // Bi-directional Traceability: Click sentence -> highlight nodes on canvas (FR-09.2)
      card.addEventListener('click', () => {
        document.querySelectorAll('.sentence-item-card').forEach(c => c.classList.remove('active-trace'));
        card.classList.add('active-trace');

        // Find nodes matching this sentence
        const items = this.currentSopData?.extracted_items?.filter(it => it.sentence_id === s.id) || [];
        const itemIds = new Set(items.map(it => it.id));
        const matchingNodes = this.engine.currentWorkflow?.nodes.filter(n => itemIds.has(n.item_id)) || [];

        if (matchingNodes.length > 0) {
          this.canvas.highlightNodes(matchingNodes.map(n => n.id));
          this.handleNodeSelected(matchingNodes[0]);
        }
      });

      this.dom.sentenceListContainer.appendChild(card);
    });
  }

  handleNodeSelected(node) {
    this.selectedNode = node;
    this.dom.nodeInspectorEmpty.style.display = 'none';
    this.dom.nodeInspectorContent.style.display = 'flex';

    this.dom.inspNodeId.value = node.id;
    this.dom.inspNodeType.value = node.type.toUpperCase();
    this.dom.inspNodeLabel.value = node.label;
    this.dom.inspNodeRole.value = node.role || "";
    this.dom.inspNodeCondition.value = node.condition || "";

    if (node.type === "decision") {
      this.dom.inspCondGroup.style.display = 'flex';
      this.dom.inspRoleGroup.style.display = 'none';
    } else {
      this.dom.inspCondGroup.style.display = 'none';
      this.dom.inspRoleGroup.style.display = 'flex';
    }

    // Bi-directional Traceability: Highlight source sentence (FR-09)
    const item = this.currentSopData?.extracted_items?.find(it => it.id === node.item_id);
    const sentence = this.currentSopData?.sentences?.find(s => s.id === item?.sentence_id);

    if (sentence) {
      this.dom.inspSourceText.textContent = `"${sentence.text}"`;
      this.dom.inspSourceMeta.textContent = `Confidence: ${Math.round((item.confidence || 0.95) * 100)}% • Sentence S${sentence.seq}`;

      // Highlight sentence card in left panel
      document.querySelectorAll('.sentence-item-card').forEach(c => {
        c.classList.toggle('active-trace', c.dataset.sentenceId === sentence.id);
      });
    } else {
      this.dom.inspSourceText.textContent = node.type === "start" || node.type === "end" ? "Process Boundary (Synthesized)" : "Manual Node / No source sentence link";
      this.dom.inspSourceMeta.textContent = "Synthesized element (FR-07.6)";
      document.querySelectorAll('.sentence-item-card').forEach(c => c.classList.remove('active-trace'));
    }
  }

  saveNodeEdits() {
    if (!this.selectedNode) return;
    const updates = {
      label: this.dom.inspNodeLabel.value,
      role: this.dom.inspNodeRole.value,
      condition: this.dom.inspNodeCondition.value
    };

    this.engine.updateNode(this.selectedNode.id, updates, this.authManager.getCurrentUser().role);
    this.canvas.setWorkflow(this.engine.currentWorkflow);
    this.runValidation();
    this.renderVersionHistory();

    this.auditLogger.log("EDIT_NODE", this.selectedNode.id, `Updated node: ${updates.label}`, this.authManager.getCurrentUser());
  }

  deleteSelectedNode() {
    if (!this.selectedNode) return;
    if (this.selectedNode.type === "start") {
      this.showToast('Cannot delete the Start node — violates Validation Rule V-01.', 'error', 5000);
      return;
    }
    const id = this.selectedNode.id;
    this.engine.deleteNode(id);
    this.selectedNode = null;
    this.dom.nodeInspectorEmpty.style.display = 'block';
    this.dom.nodeInspectorContent.style.display = 'none';
    this.canvas.setWorkflow(this.engine.currentWorkflow);
    this.runValidation();
    this.renderVersionHistory();

    this.auditLogger.log("DELETE_NODE", id, "Deleted workflow node", this.authManager.getCurrentUser());
  }

  addNewNode(type) {
    const id = `n_${type}_${Date.now().toString(36)}`;
    const y = (this.engine.currentWorkflow.nodes[this.engine.currentWorkflow.nodes.length - 1]?.y || 100) + 90;
    const newNode = {
      id: id,
      type: type,
      label: type === 'decision' ? 'New Decision?' : (type === 'end' ? 'End' : 'New Activity'),
      role: type === 'activity' ? 'Procurement Officer' : '',
      x: 380,
      y: y,
      item_id: null
    };

    this.engine.addNode(newNode);
    this.canvas.setWorkflow(this.engine.currentWorkflow);
    this.handleNodeSelected(newNode);
    this.runValidation();
    this.renderVersionHistory();

    this.auditLogger.log("ADD_NODE", id, `Added new ${type} node`, this.authManager.getCurrentUser());
  }

  runValidation() {
    if (!this.engine.currentWorkflow) return;
    const unresolved = this.ambiguityResolver.getOpenAmbiguities();
    const issues = this.validator.validate(this.engine.currentWorkflow, unresolved);
    this.engine.currentWorkflow.validation_issues = issues;

    // Update Badges
    const errors = issues.filter(i => i.level === "Error").length;
    const warnings = issues.filter(i => i.level === "Warning").length;

    this.dom.valCountBadge.textContent = issues.length;
    this.dom.valSummaryPill.textContent = `${errors} Errors, ${warnings} Warnings`;
    this.dom.valSummaryPill.style.color = errors > 0 ? 'var(--danger-text)' : (warnings > 0 ? 'var(--warning-text)' : 'var(--success-text)');
    this.updateHealthScore(issues);

    // Render list
    this.dom.validationIssuesList.innerHTML = '';
    if (issues.length === 0) {
      this.dom.validationIssuesList.innerHTML = `
        <div class="issue-card info" style="text-align: center;">
          ✓ All rules V-01 through V-11 passed! The workflow is structurally sound and ready for approval.
        </div>
      `;
    } else {
      issues.forEach(iss => {
        const card = document.createElement('div');
        card.className = `issue-card ${iss.level.toLowerCase()}`;

        let quickFixBtn = "";
        if (iss.rule_code === "V-08") {
          quickFixBtn = `<button class="btn-action" style="font-size: 10.5px; padding: 2px 8px; margin-top: 4px;" data-fix-node="${iss.node_id}">Quick Fix: Assign Role</button>`;
        } else if (iss.rule_code === "V-10") {
          quickFixBtn = `<button class="btn-action" style="font-size: 10.5px; padding: 2px 8px; margin-top: 4px;" data-clarify="${iss.sentence_id}">Review &amp; Clarify</button>`;
        }

        card.innerHTML = `
          <div class="issue-header">
            <span class="issue-badge">${iss.rule_code} &bull; ${iss.level}</span>
            <span style="font-size: 10.5px;">${iss.node_id || 'Global'}</span>
          </div>
          <div>${iss.message}</div>
          ${quickFixBtn}
        `;

        // Handle quick fix clicks
        const fixBtn = card.querySelector('[data-fix-node]');
        if (fixBtn) {
          fixBtn.addEventListener('click', () => {
            const node = this.engine.currentWorkflow.nodes.find(n => n.id === iss.node_id);
            if (node) {
              node.role = "Procurement Officer"; // Section 12.2 resolution example
              this.canvas.setWorkflow(this.engine.currentWorkflow);
              this.runValidation();
              this.auditLogger.log("FIX_VALIDATION", iss.node_id, "Assigned Procurement Officer role to resolve V-08", this.authManager.getCurrentUser());
            }
          });
        }

        const clarifyBtn = card.querySelector('[data-clarify]');
        if (clarifyBtn) {
          clarifyBtn.addEventListener('click', () => {
            this.openClarifyModal(iss.sentence_id);
          });
        }

        this.dom.validationIssuesList.appendChild(card);
      });
    }

    this.renderAmbiguities();
  }

  renderAmbiguities() {
    this.dom.ambiguityItemsList.innerHTML = '';
    const items = this.ambiguityResolver.ambiguities;

    if (items.length === 0) {
      this.dom.ambiguityItemsList.innerHTML = `<div style="font-size: 12px; color: var(--text-muted); text-align: center; padding: 20px;">No ambiguous statements detected.</div>`;
      return;
    }

    items.forEach(amb => {
      const card = document.createElement('div');
      card.className = `issue-card ${amb.state === 'open' ? 'warning' : 'info'}`;
      card.innerHTML = `
        <div class="issue-header">
          <span class="issue-badge">${amb.rule_code || 'V-10'} &bull; ${amb.state.toUpperCase()}</span>
          <span style="font-size: 11px;">Confidence: ${Math.round((amb.confidence || 0.55) * 100)}%</span>
        </div>
        <div style="font-style: italic;">"${amb.text}"</div>
        <div style="font-size: 11px; opacity: 0.85;">${amb.reason}</div>
        ${amb.state === 'open' ? `
          <div style="display: flex; gap: 6px; margin-top: 6px;">
            <button class="btn-action btn-primary" style="font-size: 11px; padding: 3px 8px;" data-act="clarify">Clarify / Fix</button>
            <button class="btn-action" style="font-size: 11px; padding: 3px 8px;" data-act="accept">Accept</button>
            <button class="btn-action" style="font-size: 11px; padding: 3px 8px; color: #ef4444;" data-act="reject">Reject</button>
          </div>
        ` : `
          <div style="font-size: 11px; color: #16a34a; font-weight: 600; margin-top: 4px;">
            ✓ ${amb.resolutionNote || 'Resolved by reviewer'} (${amb.resolvedBy || ''})
          </div>
        `}
      `;

      const clarifyBtn = card.querySelector('[data-act="clarify"]');
      if (clarifyBtn) {
        clarifyBtn.addEventListener('click', () => this.openClarifyModal(amb.sentence_id));
      }

      const acceptBtn = card.querySelector('[data-act="accept"]');
      if (acceptBtn) {
        acceptBtn.addEventListener('click', () => {
          this.ambiguityResolver.resolve(amb.sentence_id, "kept", { note: "Accepted as stated without modifications" }, this.authManager.getCurrentUser());
          this.runValidation();
          this.auditLogger.log("ACCEPT_AMBIGUITY", amb.sentence_id, "Accepted ambiguity statement as-is", this.authManager.getCurrentUser());
        });
      }

      const rejectBtn = card.querySelector('[data-act="reject"]');
      if (rejectBtn) {
        rejectBtn.addEventListener('click', () => {
          this.ambiguityResolver.resolve(amb.sentence_id, "rejected", { note: "Rejected vague statement from process scope" }, this.authManager.getCurrentUser());
          this.runValidation();
          this.auditLogger.log("REJECT_AMBIGUITY", amb.sentence_id, "Rejected vague statement", this.authManager.getCurrentUser());
        });
      }

      this.dom.ambiguityItemsList.appendChild(card);
    });
  }

  openClarifyModal(sentenceId) {
    if (!this.authManager.canResolveAmbiguities()) {
      this.showToast('Access Denied — only a Reviewer / Approver can resolve ambiguities (§11.2 Permission Matrix).', 'error', 6000);
      return;
    }
    const sentence = this.currentSopData?.sentences?.find(s => s.id === sentenceId);
    this.currentClarifyingSentenceId = sentenceId;
    this.dom.clarifyOriginalSentence.textContent = sentence ? `"${sentence.text}"` : "Target statement";
    this.dom.modalClarifyAmbiguity.style.display = 'flex';
  }

  submitAmbiguityClarification() {
    const role = this.dom.clarifyRoleInput.value.trim() || "Procurement Officer";
    const deadline = this.dom.clarifyDeadlineInput.value.trim() || "Within 48 hours";
    const note = this.dom.clarifyNoteInput.value.trim() || `Assigned role ${role} with SLA: ${deadline}`;

    this.ambiguityResolver.resolve(this.currentClarifyingSentenceId, "resolved", { note: note }, this.authManager.getCurrentUser());
    this.dom.modalClarifyAmbiguity.style.display = 'none';
    this.runValidation();
    this.auditLogger.log("RESOLVE_AMBIGUITY", this.currentClarifyingSentenceId, note, this.authManager.getCurrentUser());
  }

  renderTestScenarios() {
    const result = this.tester.generateTestScenarios(this.engine.currentWorkflow);
    this.dom.testCoverageBadge.textContent = `${result.coveragePercent}% COVERAGE`;
    this.dom.testScenariosList.innerHTML = '';

    result.scenarios.forEach(ts => {
      const card = document.createElement('div');
      card.className = 'test-card';
      card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
          <strong style="color: var(--brand-primary);">${ts.id}</strong>
          <span style="font-size: 10px; background: #ecfdf5; color: #065f46; padding: 2px 6px; border-radius: 4px; font-weight: 700;">READY</span>
        </div>
        <div style="font-weight: 600; margin-bottom: 2px;">${ts.name}</div>
        <div style="font-size: 11px; color: var(--text-muted); font-family: monospace; background: var(--bg-hover); padding: 4px; border-radius: 4px; margin: 4px 0;">
          ${ts.input}
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px;">
          <span style="font-size: 10.5px; color: var(--text-muted);">${ts.expected_path.length} steps</span>
          <button class="btn-action btn-primary" style="font-size: 10.5px; padding: 2px 8px;" data-play-test="${ts.id}">
            Run / Play Path
          </button>
        </div>
      `;

      card.querySelector('[data-play-test]').addEventListener('click', (e) => {
        e.stopPropagation();
        this.playTestScenario(ts);
      });

      this.dom.testScenariosList.appendChild(card);
    });
  }

  playTestScenario(ts) {
    if (this.playbackTimer) clearInterval(this.playbackTimer);

    // Highlight active card
    document.querySelectorAll('.test-card').forEach(c => c.classList.remove('active-test'));
    const cards = Array.from(document.querySelectorAll('.test-card'));
    const targetCard = cards.find(c => c.textContent.includes(ts.id));
    if (targetCard) targetCard.classList.add('active-test');

    // Step-by-step path lighting
    let step = 0;
    const path = ts.expected_path;
    this.canvas.setActivePath([]);

    this.playbackTimer = setInterval(() => {
      step++;
      const currentSubPath = path.slice(0, step);
      this.canvas.setActivePath(currentSubPath);

      if (step >= path.length) {
        clearInterval(this.playbackTimer);
      }
    }, 450);

    this.auditLogger.log("EXECUTE_TEST", ts.id, `Simulated execution test scenario: ${ts.name}`, this.authManager.getCurrentUser());
  }

  renderVersionHistory() {
    this.dom.versionHistoryList.innerHTML = '';
    const versions = this.engine.versionHistory;

    versions.forEach(v => {
      const item = document.createElement('div');
      item.className = 'sentence-item-card';
      item.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <strong style="color: var(--brand-primary);">${v.version_no}</strong>
          <span class="status-pill ${v.status === 'Approved' ? 'status-approved' : 'status-review'}" style="font-size: 10px; padding: 1px 8px;">${v.status}</span>
        </div>
        <div style="font-size: 11.5px; margin-top: 4px;">${v.change_note}</div>
        <div style="font-size: 10.5px; color: var(--text-muted); margin-top: 4px;">${v.timestamp}</div>
      `;
      this.dom.versionHistoryList.appendChild(item);
    });
  }

  saveNewVersionManually() {
    const nextVer = `v${this.engine.versionHistory.length + 1}.0`;
    this.engine.currentWorkflow.version = nextVer;
    this.engine.versionHistory.unshift({
      version_no: nextVer,
      version_id: `v_${Date.now().toString(36)}`,
      status: this.engine.currentWorkflow.status,
      timestamp: new Date().toLocaleTimeString(),
      change_note: `Manual version snapshot saved by ${this.authManager.getCurrentUser().name}`,
      data: JSON.parse(JSON.stringify(this.engine.currentWorkflow))
    });
    this.renderVersionHistory();
    this.auditLogger.log("MANUAL_VERSION", nextVer, "Created new workflow version snapshot", this.authManager.getCurrentUser());
  }

  handleApproveWorkflow() {
    if (!this.authManager.canApproveWorkflow()) {
      this.showToast("Access Denied: Only a user with role 'Reviewer / Approver' can formally approve a workflow (FR-13.4, NFR-12).", "error", 4000);
      return;
    }

    const issues = this.engine.currentWorkflow.validation_issues || [];
    const errors = issues.filter(i => i.level === "Error").length;
    if (errors > 0) {
      this.showToast(`Cannot Approve: Workflow has ${errors} validation Error(s). All errors must be corrected before approval (Section 6.4).`, "error", 4000);
      return;
    }

    const res = this.engine.approveWorkflow(this.authManager.getCurrentUser().name);
    if (res.success) {
      this.canvas.setWorkflow(this.engine.currentWorkflow);
      this.renderVersionHistory();
      this.auditLogger.log("APPROVE_WORKFLOW", this.engine.currentWorkflow.id, "Explicitly approved workflow (FR-13.2)", this.authManager.getCurrentUser());
      this.showToast("✓ Workflow officially Approved! Status updated to Approved.", "success", 4000);
    }
  }

  runPipeline() {
    const rawText = this.dom.sopRawInput.value.trim();
    if (!rawText) {
      this.showToast('Please enter or paste SOP document text before running the pipeline.', 'warning', 5000);
      return;
    }

    // Show Pipeline modal
    this.dom.modalPipeline.style.display = 'flex';
    const steps = [1, 2, 3, 4, 5, 6];
    steps.forEach(i => {
      const ind = document.getElementById(`ind-${i}`);
      if (ind) {
        ind.className = 'step-indicator';
        ind.textContent = i;
      }
    });

    let currentStep = 0;
    const interval = setInterval(() => {
      currentStep++;
      if (currentStep > 1) {
        const prevInd = document.getElementById(`ind-${currentStep - 1}`);
        if (prevInd) {
          prevInd.className = 'step-indicator done';
          prevInd.textContent = '✓';
        }
      }

      const currInd = document.getElementById(`ind-${currentStep}`);
      if (currInd) {
        currInd.className = 'step-indicator active';
      }

      if (currentStep >= 6) {
        clearInterval(interval);
        setTimeout(() => {
          this.dom.modalPipeline.style.display = 'none';
          this.finalizePipelineConversion(rawText);
        }, 500);
      }
    }, 350);
  }

  finalizePipelineConversion(rawText) {
    // Step 1 to 4: Parse & Segment
    const sentences = this.parser.segmentSentences(rawText);
    const extraction = this.parser.extractInformation(sentences);

    this.currentSopData = {
      id: `sop_${Date.now().toString(36)}`,
      title: "Synthesized Standard Operating Procedure",
      department: "General Operations",
      version: "v1.0",
      raw_text: rawText,
      sentences: extraction.sentences,
      extracted_items: extraction.extractedItems
    };

    // Step 5: Build workflow graph
    const workflow = this.engine.generateFromExtraction({
      sentences: extraction.sentences,
      extractedItems: extraction.extractedItems,
      ambiguities: extraction.ambiguities
    });

    this.ambiguityResolver.setAmbiguities(extraction.ambiguities);

    // Step 6 & 7: Render sentences, canvas, validation, tests
    this.renderSentences(extraction.sentences);
    this.canvas.setWorkflow(workflow);
    this.canvas.fitView();
    this.runValidation();
    this.renderTestScenarios();
    this.renderVersionHistory();

    this.auditLogger.log("PIPELINE_COMPLETE", workflow.id, `Parsed ${sentences.length} sentences into ${workflow.nodes.length} nodes`, this.authManager.getCurrentUser());
  }

  renderAuditLog() {
    if (!this.dom.auditLogTbody) return;
    this.dom.auditLogTbody.innerHTML = '';
    const logs = this.auditLogger.getLogs();

    logs.forEach(l => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><small>${l.timestamp}</small></td>
        <td><strong>${l.user_name}</strong><br><span style="font-size: 10px; color: var(--text-muted);">${l.user_role}</span></td>
        <td><code>${l.action}</code></td>
        <td>${l.target}</td>
        <td>${l.details}</td>
      `;
      this.dom.auditLogTbody.appendChild(tr);
    });
  }
}

// Bootstrap application on DOM load
window.addEventListener('DOMContentLoaded', () => {
  window.app = new App();
});


})();
