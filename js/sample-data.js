/**
 * Sample Datasets for Automatic SOP-to-Workflow Converter
 * CSMC502 - Software Engineering Lab, Tezpur University
 */

export const SAMPLE_SOPS = {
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
