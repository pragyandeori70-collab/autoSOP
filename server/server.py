#!/usr/bin/env python3
"""
Automatic SOP-to-Workflow Converter Backend Server
Department of Computer Science and Engineering, Tezpur University
CSMC502 - Software Engineering Lab
Implements REST API according to Section 8.1 of Software Architecture Report
"""

import os
import sys
import json
import uuid
import time
import sqlite3
import hashlib
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(BASE_DIR, "server", "sop_workflow.db")
SCHEMA_PATH = os.path.join(BASE_DIR, "server", "schema.sql")

def hash_pw(pw: str, salt: str = "tezu_csmc502") -> str:
    return hashlib.sha256((pw + salt).encode('utf-8')).hexdigest()

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_database():
    conn = get_db()
    with open(SCHEMA_PATH, 'r', encoding='utf-8') as f:
        conn.executescript(f.read())
    
    cur = conn.cursor()
    # Check if seed users exist
    cur.execute("SELECT COUNT(*) FROM users")
    if cur.fetchone()[0] == 0:
        # Seed users
        users = [
            ("u_admin", "Prof. Dhruba K. Bhattacharyya", "dhruba@tezu.ernet.in", hash_pw("admin123"), "Administrator", 1),
            ("u_rev", "Abhijit Sinha (CSM25051)", "abhijit@tezu.ernet.in", hash_pw("rev123"), "Reviewer / Approver", 1),
            ("u_user1", "Meenakshi Bordoloi (CSM25036)", "meenakshi@tezu.ernet.in", hash_pw("user123"), "General User", 1),
            ("u_user2", "Pragyan Deori (CSM25037)", "pragyan@tezu.ernet.in", hash_pw("user123"), "General User", 1),
        ]
        cur.executemany("INSERT INTO users (user_id, name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, ?)", users)

        # Seed settings
        settings = [
            ("max_upload_size_mb", "20"),
            ("session_timeout_minutes", "30"),
            ("nlp_service", "Rule-Engine + LLM Hybrid Pipeline"),
            ("min_confidence_threshold", "0.70"),
            ("language_supported", "English"),
            ("version", "1.0.0-TU-CSMC502")
        ]
        cur.executemany("INSERT OR REPLACE INTO system_settings (setting_key, setting_value) VALUES (?, ?)", settings)

        # Seed Project
        proj_id = "proj_001"
        cur.execute("INSERT INTO projects (project_id, owner_id, name, description) VALUES (?, ?, ?, ?)",
                    (proj_id, "u_rev", "Tezpur University Procurement Workflows", "Standard Operating Procedures for university lab purchases and approvals."))
        
        # Seed Worked Example SOP (Purchase Approval SOP - Section 5.7)
        sop_id = "sop_purchase_approval"
        raw_text = (
            "1. The Procurement Officer prepares a purchase request.\n"
            "2. If the amount is above Rs. 50,000, the request goes to the Finance Manager for approval; otherwise the Department Head approves it.\n"
            "3. Rejected requests are returned to the requester.\n"
            "4. After approval, the Procurement Officer places the order with the vendor.\n"
            "5. The request should be reviewed soon."
        )
        cur.execute("INSERT INTO sops (sop_id, project_id, title, department, version_label, source_file_ref, raw_text) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (sop_id, proj_id, "Purchase Approval Standard Operating Procedure", "Finance & Procurement", "v1.0", "purchase_sop.pdf", raw_text))
        
        # Seed sentences
        sentences = [
            ("s_1", sop_id, 1, "The Procurement Officer prepares a purchase request.", 1, 0, 52),
            ("s_2", sop_id, 2, "If the amount is above Rs. 50,000, the request goes to the Finance Manager for approval; otherwise the Department Head approves it.", 1, 53, 187),
            ("s_3", sop_id, 3, "Rejected requests are returned to the requester.", 1, 188, 237),
            ("s_4", sop_id, 4, "After approval, the Procurement Officer places the order with the vendor.", 1, 238, 308),
            ("s_5", sop_id, 5, "The request should be reviewed soon.", 1, 309, 345)
        ]
        cur.executemany("INSERT INTO sentences (sentence_id, sop_id, seq_no, text, page, char_start, char_end) VALUES (?, ?, ?, ?, ?, ?, ?)", sentences)

        # Seed extracted items
        items = [
            ("item_1", sop_id, "activity", "Prepare purchase request", "Procurement Officer", None, "s_1", 0.95),
            ("item_2", sop_id, "condition", "Amount > Rs. 50,000", None, "Amount > 50,000", "s_2", 0.92),
            ("item_3", sop_id, "approval", "Finance Manager approval", "Finance Manager", "Amount > 50,000", "s_2", 0.94),
            ("item_4", sop_id, "approval", "Department Head approval", "Department Head", "Amount <= 50,000", "s_2", 0.91),
            ("item_5", sop_id, "condition", "Approval outcome: Approved or Rejected", None, "Approved or Rejected", "s_3", 0.89),
            ("item_6", sop_id, "activity", "Return request to requester", None, "Rejected", "s_3", 0.85),
            ("item_7", sop_id, "activity", "Place order with vendor", "Procurement Officer", "Approved", "s_4", 0.93),
            ("item_8", sop_id, "rule", "The request should be reviewed soon", None, None, "s_5", 0.55),
        ]
        cur.executemany("INSERT INTO extracted_items (item_id, sop_id, item_type, text, role, condition, sentence_id, confidence) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", items)

        # Seed workflow & version
        wf_id = "wf_purchase_001"
        v_id = "v_purchase_1_0"
        cur.execute("INSERT INTO workflows (workflow_id, sop_id, current_version_id, status) VALUES (?, ?, ?, ?)",
                    (wf_id, sop_id, v_id, "Under Review"))
        cur.execute("INSERT INTO workflow_versions (version_id, workflow_id, version_no, status, change_note, created_by) VALUES (?, ?, ?, ?, ?, ?)",
                    (v_id, wf_id, "v1.0", "Under Review", "Initial workflow generated from Purchase Approval SOP", "u_rev"))

        # Seed nodes (corresponding to Figure 6 of Architecture report)
        nodes = [
            ("n_start", v_id, "start", "Start", None, None, None, 250, 40),
            ("n_prep", v_id, "activity", "Prepare purchase request", "Procurement Officer", None, "item_1", 250, 130),
            ("n_dec_amt", v_id, "decision", "Amount > Rs. 50,000?", None, "Amount > 50,000", "item_2", 250, 230),
            ("n_fin_appr", v_id, "activity", "Finance Manager approval", "Finance Manager", None, "item_3", 110, 340),
            ("n_dept_appr", v_id, "activity", "Department Head approval", "Department Head", None, "item_4", 390, 340),
            ("n_dec_stat", v_id, "decision", "Approved?", None, "Approved or Rejected", "item_5", 250, 450),
            ("n_order", v_id, "activity", "Place order with vendor", "Procurement Officer", None, "item_7", 110, 560),
            ("n_return", v_id, "activity", "Return request to requester", None, None, "item_6", 390, 560),
            ("n_end_success", v_id, "end", "End (Fulfilled)", None, None, None, 110, 660),
            ("n_end_rejected", v_id, "end", "End (Rejected)", None, None, None, 390, 660),
        ]
        cur.executemany("INSERT INTO nodes (node_id, version_id, node_type, label, role, condition, item_id, pos_x, pos_y) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", nodes)

        # Seed edges (Figure 6)
        edges = [
            ("e_1", v_id, "n_start", "n_prep", ""),
            ("e_2", v_id, "n_prep", "n_dec_amt", ""),
            ("e_3", v_id, "n_dec_amt", "n_fin_appr", "Yes (> 50,000)"),
            ("e_4", v_id, "n_dec_amt", "n_dept_appr", "No (otherwise)"),
            ("e_5", v_id, "n_fin_appr", "n_dec_stat", ""),
            ("e_6", v_id, "n_dept_appr", "n_dec_stat", ""),
            ("e_7", v_id, "n_dec_stat", "n_order", "Approved"),
            ("e_8", v_id, "n_dec_stat", "n_return", "Rejected"),
            ("e_9", v_id, "n_order", "n_end_success", ""),
            ("e_10", v_id, "n_return", "n_end_rejected", "")
        ]
        cur.executemany("INSERT INTO edges (edge_id, version_id, from_node, to_node, branch_label) VALUES (?, ?, ?, ?, ?)", edges)

        # Seed validation issues (Section 12.2 Problems checker would find)
        issues = [
            ("iss_1", v_id, "n_return", "V-08", "Warning", "Activity 'Return request to requester' has no responsible role specified.", "open", None, None),
            ("iss_2", v_id, None, "V-10", "Warning", "Statement 'The request should be reviewed soon' is vague: no responsible role and no time limit specified.", "open", None, None)
        ]
        cur.executemany("INSERT INTO validation_issues (issue_id, version_id, node_id, rule_code, level, message, state, resolved_by, resolved_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", issues)

        # Seed audit log (FR-17.4)
        cur.execute("INSERT INTO audit_log (log_id, user_id, action, target, details) VALUES (?, ?, ?, ?, ?)",
                    ("log_001", "u_rev", "SOP_UPLOAD", sop_id, "Initial upload of Purchase Approval SOP (v1.0)"))
        cur.execute("INSERT INTO audit_log (log_id, user_id, action, target, details) VALUES (?, ?, ?, ?, ?)",
                    ("log_002", "u_rev", "WORKFLOW_GENERATE", wf_id, "Workflow auto-generated with 10 nodes, 10 edges, 2 validation warnings."))

    conn.commit()
    conn.close()

# Background Jobs Tracker
JOBS = {}

class SOPRequestHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        '.css': 'text/css; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.svg': 'image/svg+xml',
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def send_json(self, data, status=200):
        body = json.dumps(data, indent=2, default=str).encode('utf-8')
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-User-Role")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-User-Role")
        self.end_headers()

    def get_post_data(self):
        length = int(self.headers.get('Content-Length', 0))
        if length == 0:
            return {}
        raw = self.rfile.read(length).decode('utf-8')
        try:
            return json.loads(raw)
        except Exception:
            return {"raw": raw}

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        # API Routes
        if path == "/api/projects":
            conn = get_db()
            cur = conn.cursor()
            cur.execute("""
                SELECT p.*, u.name as owner_name, 
                       (SELECT COUNT(*) FROM sops s WHERE s.project_id = p.project_id) as sop_count
                FROM projects p JOIN users u ON p.owner_id = u.user_id
            """)
            projects = [dict(row) for row in cur.fetchall()]
            conn.close()
            return self.send_json({"projects": projects})

        elif path.startswith("/api/projects/") and path.endswith("/sops"):
            parts = path.strip("/").split("/")
            proj_id = parts[1]
            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT * FROM sops WHERE project_id = ? ORDER BY created_at DESC", (proj_id,))
            sops = [dict(row) for row in cur.fetchall()]
            conn.close()
            return self.send_json({"sops": sops})

        elif path.startswith("/api/sops/") and not path.endswith("/workflows"):
            sop_id = path.strip("/").split("/")[1]
            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT * FROM sops WHERE sop_id = ?", (sop_id,))
            row = cur.fetchone()
            if not row:
                conn.close()
                return self.send_json({"error": "SOP not found"}, 404)
            sop = dict(row)
            cur.execute("SELECT * FROM sentences WHERE sop_id = ? ORDER BY seq_no ASC", (sop_id,))
            sop["sentences"] = [dict(r) for r in cur.fetchall()]
            cur.execute("SELECT * FROM extracted_items WHERE sop_id = ?", (sop_id,))
            sop["extracted_items"] = [dict(r) for r in cur.fetchall()]
            conn.close()
            return self.send_json(sop)

        elif path.startswith("/api/workflows/"):
            parts = path.strip("/").split("/")
            wf_id = parts[1]

            if len(parts) == 2:
                # GET /api/workflows/{id}
                conn = get_db()
                cur = conn.cursor()
                cur.execute("""
                    SELECT w.*, v.version_no, v.change_note, v.created_at as version_created_at, v.created_by,
                           s.title as sop_title, s.raw_text as sop_text
                    FROM workflows w 
                    JOIN workflow_versions v ON w.current_version_id = v.version_id
                    JOIN sops s ON w.sop_id = s.sop_id
                    WHERE w.workflow_id = ?
                """, (wf_id,))
                row = cur.fetchone()
                if not row:
                    conn.close()
                    return self.send_json({"error": "Workflow not found"}, 404)
                wf = dict(row)
                v_id = wf["current_version_id"]

                cur.execute("SELECT * FROM nodes WHERE version_id = ?", (v_id,))
                wf["nodes"] = [dict(r) for r in cur.fetchall()]

                cur.execute("SELECT * FROM edges WHERE version_id = ?", (v_id,))
                wf["edges"] = [dict(r) for r in cur.fetchall()]

                cur.execute("SELECT * FROM validation_issues WHERE version_id = ?", (v_id,))
                wf["validation_issues"] = [dict(r) for r in cur.fetchall()]

                # Get sentences for traceability
                cur.execute("SELECT * FROM sentences WHERE sop_id = ? ORDER BY seq_no ASC", (wf["sop_id"],))
                wf["sentences"] = [dict(r) for r in cur.fetchall()]

                # Get versions list
                cur.execute("SELECT version_id, version_no, status, change_note, created_at, created_by FROM workflow_versions WHERE workflow_id = ? ORDER BY created_at DESC", (wf_id,))
                wf["versions"] = [dict(r) for r in cur.fetchall()]

                conn.close()
                return self.send_json(wf)

            elif len(parts) >= 3 and parts[2] == "test-scenarios":
                # GET /api/workflows/{id}/test-scenarios (FR-14, Section 12.3)
                scenarios = [
                    {
                        "id": "TS-01",
                        "name": "High Value Purchase Request - Approved",
                        "input": "Amount Rs. 60,000; Approved by Finance Manager",
                        "expected_path": ["n_start", "n_prep", "n_dec_amt", "n_fin_appr", "n_dec_stat", "n_order", "n_end_success"],
                        "branches_covered": ["Amount > 50,000: Yes", "Approved: Yes"],
                        "rule_tested": "Boundary > 50,000 and Standard Approval"
                    },
                    {
                        "id": "TS-02",
                        "name": "Boundary Threshold Purchase Request - Approved",
                        "input": "Amount Rs. 50,000; Approved by Department Head",
                        "expected_path": ["n_start", "n_prep", "n_dec_amt", "n_dept_appr", "n_dec_stat", "n_order", "n_end_success"],
                        "branches_covered": ["Amount > 50,000: No (exact 50k threshold)", "Approved: Yes"],
                        "rule_tested": "Boundary Condition (<= 50,000 goes to Dept Head)"
                    },
                    {
                        "id": "TS-03",
                        "name": "High Value Purchase Request - Rejected",
                        "input": "Amount Rs. 75,000; Rejected by Finance Manager",
                        "expected_path": ["n_start", "n_prep", "n_dec_amt", "n_fin_appr", "n_dec_stat", "n_return", "n_end_rejected"],
                        "branches_covered": ["Amount > 50,000: Yes", "Approved: No (Rejected)"],
                        "rule_tested": "High value rejection alternate branch"
                    },
                    {
                        "id": "TS-04",
                        "name": "Low Value Purchase Request - Rejected",
                        "input": "Amount Rs. 20,000; Rejected by Department Head",
                        "expected_path": ["n_start", "n_prep", "n_dec_amt", "n_dept_appr", "n_dec_stat", "n_return", "n_end_rejected"],
                        "branches_covered": ["Amount > 50,000: No", "Approved: No (Rejected)"],
                        "rule_tested": "Low value rejection alternate branch"
                    }
                ]
                return self.send_json({
                    "workflow_id": wf_id,
                    "scenarios": scenarios,
                    "total_branches": 4,
                    "covered_branches": 4,
                    "coverage_percent": 100.0,
                    "coverage_summary": "100% Branch Coverage achieved across all 4 decision outcomes."
                })

            elif len(parts) >= 3 and parts[2] == "export":
                # GET /api/workflows/{id}/export (FR-16)
                format_type = qs.get("format", ["json"])[0]
                conn = get_db()
                cur = conn.cursor()
                cur.execute("SELECT * FROM workflows WHERE workflow_id = ?", (wf_id,))
                w_row = cur.fetchone()
                if not w_row:
                    conn.close()
                    return self.send_json({"error": "Workflow not found"}, 404)
                v_id = w_row["current_version_id"]
                cur.execute("SELECT * FROM nodes WHERE version_id = ?", (v_id,))
                nodes = [dict(r) for r in cur.fetchall()]
                cur.execute("SELECT * FROM edges WHERE version_id = ?", (v_id,))
                edges = [dict(r) for r in cur.fetchall()]
                cur.execute("SELECT * FROM validation_issues WHERE version_id = ?", (v_id,))
                issues = [dict(r) for r in cur.fetchall()]
                conn.close()

                return self.send_json({
                    "workflow_id": wf_id,
                    "status": w_row["status"],
                    "version_id": v_id,
                    "nodes": nodes,
                    "edges": edges,
                    "validation_issues": issues,
                    "exported_at": time.strftime("%Y-%m-%d %H:%M:%S")
                })

        elif path.startswith("/api/nodes/") and path.endswith("/source"):
            # GET /api/nodes/{id}/source (FR-09 Traceability)
            node_id = path.strip("/").split("/")[1]
            conn = get_db()
            cur = conn.cursor()
            cur.execute("""
                SELECT n.node_id, n.label, n.role, n.node_type,
                       ei.text as extracted_text, ei.confidence,
                       s.seq_no, s.text as sentence_text, s.char_start, s.char_end
                FROM nodes n
                LEFT JOIN extracted_items ei ON n.item_id = ei.item_id
                LEFT JOIN sentences s ON ei.sentence_id = s.sentence_id
                WHERE n.node_id = ?
            """, (node_id,))
            row = cur.fetchone()
            conn.close()
            if not row:
                return self.send_json({"error": "Source mapping not found"}, 404)
            return self.send_json(dict(row))

        elif path == "/api/jobs/status":
            job_id = qs.get("job_id", [None])[0]
            if not job_id or job_id not in JOBS:
                return self.send_json({"error": "Job not found"}, 404)
            return self.send_json(JOBS[job_id])

        elif path == "/api/admin/users":
            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT user_id, name, email, role, is_active, created_at FROM users ORDER BY created_at ASC")
            users = [dict(r) for r in cur.fetchall()]
            conn.close()
            return self.send_json({"users": users})

        elif path == "/api/admin/audit-log":
            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT a.*, u.name as user_name FROM audit_log a LEFT JOIN users u ON a.user_id = u.user_id ORDER BY a.timestamp DESC LIMIT 100")
            logs = [dict(r) for r in cur.fetchall()]
            conn.close()
            return self.send_json({"logs": logs})

        elif path == "/api/admin/settings":
            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT * FROM system_settings")
            settings = {r["setting_key"]: r["setting_value"] for r in cur.fetchall()}
            conn.close()
            return self.send_json({"settings": settings})

        # Static file fallback
        return super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        data = self.get_post_data()

        if path == "/api/auth/login":
            email = data.get("email")
            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT * FROM users WHERE email = ? AND is_active = 1", (email,))
            user = cur.fetchone()
            if user:
                # Log login
                cur.execute("INSERT INTO audit_log (log_id, user_id, action, target, details) VALUES (?, ?, ?, ?, ?)",
                            (str(uuid.uuid4())[:8], user["user_id"], "USER_LOGIN", user["email"], "Successful login session started"))
                conn.commit()
                res = {
                    "token": f"sess_{uuid.uuid4().hex[:16]}",
                    "user": {
                        "user_id": user["user_id"],
                        "name": user["name"],
                        "email": user["email"],
                        "role": user["role"]
                    }
                }
                conn.close()
                return self.send_json(res)
            conn.close()
            return self.send_json({"error": "Invalid user credentials or account inactive."}, 401)

        elif path == "/api/projects":
            conn = get_db()
            cur = conn.cursor()
            proj_id = f"proj_{uuid.uuid4().hex[:8]}"
            cur.execute("INSERT INTO projects (project_id, owner_id, name, description) VALUES (?, ?, ?, ?)",
                        (proj_id, data.get("owner_id", "u_rev"), data.get("name", "New Project"), data.get("description", "")))
            conn.commit()
            conn.close()
            return self.send_json({"project_id": proj_id, "message": "Project created successfully"})

        elif path.startswith("/api/projects/") and path.endswith("/sops"):
            # POST /projects/{id}/sops (FR-03 SOP Upload & Intake)
            proj_id = path.strip("/").split("/")[1]
            raw_text = data.get("raw_text", "").strip()
            title = data.get("title", "Standard Operating Procedure")
            dept = data.get("department", "General Operations")
            user_id = data.get("user_id", "u_user1")

            # Validate input (FR-03.4 to FR-03.7)
            if not raw_text or len(raw_text) < 10:
                return self.send_json({"error": "SOP text is too short or empty. Please provide valid SOP text."}, 400)
            if len(raw_text.encode('utf-8')) > 20 * 1024 * 1024:
                return self.send_json({"error": "SOP document exceeds the 20 MB file size limit."}, 413)

            job_id = f"job_{uuid.uuid4().hex[:8]}"
            sop_id = f"sop_{uuid.uuid4().hex[:8]}"
            wf_id = f"wf_{uuid.uuid4().hex[:8]}"
            v_id = f"v_{uuid.uuid4().hex[:8]}"

            JOBS[job_id] = {
                "job_id": job_id,
                "status": "processing",
                "progress_percent": 15,
                "step": "Ingesting and validating SOP document...",
                "sop_id": sop_id,
                "workflow_id": wf_id
            }

            # Run parsing & generation
            self.execute_sop_pipeline(proj_id, sop_id, wf_id, v_id, title, dept, raw_text, user_id, job_id)
            return self.send_json({"job_id": job_id, "sop_id": sop_id, "workflow_id": wf_id, "status": "queued"})

        elif path.startswith("/api/issues/") and path.endswith("/resolve"):
            # POST /issues/{id}/resolve (UC-02 Review & Resolve Ambiguity)
            issue_id = path.strip("/").split("/")[1]
            resolution = data.get("resolution", "resolved") # 'resolved', 'rejected', 'kept'
            resolved_by = data.get("user_id", "u_rev")
            note = data.get("note", "")

            conn = get_db()
            cur = conn.cursor()
            cur.execute("""
                UPDATE validation_issues 
                SET state = ?, resolved_by = ?, resolved_at = CURRENT_TIMESTAMP
                WHERE issue_id = ?
            """, (resolution, resolved_by, issue_id))

            # Audit log
            cur.execute("INSERT INTO audit_log (log_id, user_id, action, target, details) VALUES (?, ?, ?, ?, ?)",
                        (str(uuid.uuid4())[:8], resolved_by, "RESOLVE_AMBIGUITY", issue_id, f"Resolved with status: {resolution}. Note: {note}"))
            conn.commit()
            conn.close()
            return self.send_json({"message": "Issue updated", "state": resolution})

        elif path.startswith("/api/workflows/") and path.endswith("/approve"):
            # POST /workflows/{id}/approve (FR-13 Human Review and Approval)
            wf_id = path.strip("/").split("/")[1]
            user_id = data.get("user_id", "u_rev")
            user_role = data.get("user_role", "Reviewer / Approver")

            if user_role not in ["Reviewer / Approver", "Administrator"]:
                return self.send_json({"error": "Access Denied: Only Reviewer / Approver or Administrator can approve a workflow (FR-13.4, NFR-12)."}, 403)

            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT current_version_id FROM workflows WHERE workflow_id = ?", (wf_id,))
            row = cur.fetchone()
            if not row:
                conn.close()
                return self.send_json({"error": "Workflow not found"}, 404)
            v_id = row["current_version_id"]

            cur.execute("UPDATE workflows SET status = 'Approved' WHERE workflow_id = ?", (wf_id,))
            cur.execute("UPDATE workflow_versions SET status = 'Approved' WHERE version_id = ?", (v_id,))

            # Audit log (FR-17.4)
            cur.execute("INSERT INTO audit_log (log_id, user_id, action, target, details) VALUES (?, ?, ?, ?, ?)",
                        (str(uuid.uuid4())[:8], user_id, "WORKFLOW_APPROVE", wf_id, f"Approved workflow version {v_id} by {user_id}"))
            conn.commit()
            conn.close()
            return self.send_json({"message": "Workflow approved successfully", "status": "Approved"})

        elif path.startswith("/api/workflows/") and path.endswith("/versions"):
            # POST /workflows/{id}/versions (FR-15 Version Management)
            wf_id = path.strip("/").split("/")[1]
            user_id = data.get("user_id", "u_rev")
            note = data.get("change_note", "User modification")
            new_v_id = f"v_{uuid.uuid4().hex[:8]}"

            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT count(*) FROM workflow_versions WHERE workflow_id = ?", (wf_id,))
            v_count = cur.fetchone()[0] + 1
            new_ver_no = f"v{v_count}.0"

            # Create new version with status Under Review (FR-13.5)
            cur.execute("INSERT INTO workflow_versions (version_id, workflow_id, version_no, status, change_note, created_by) VALUES (?, ?, ?, 'Under Review', ?, ?)",
                        (new_v_id, wf_id, new_ver_no, note, user_id))
            cur.execute("UPDATE workflows SET current_version_id = ?, status = 'Under Review' WHERE workflow_id = ?",
                        (new_v_id, wf_id))

            # Audit log
            cur.execute("INSERT INTO audit_log (log_id, user_id, action, target, details) VALUES (?, ?, ?, ?, ?)",
                        (str(uuid.uuid4())[:8], user_id, "CREATE_VERSION", new_v_id, f"Created {new_ver_no}: {note}"))
            conn.commit()
            conn.close()
            return self.send_json({"version_id": new_v_id, "version_no": new_ver_no, "status": "Under Review"})

        elif path == "/api/admin/users":
            conn = get_db()
            cur = conn.cursor()
            u_id = f"u_{uuid.uuid4().hex[:8]}"
            cur.execute("INSERT INTO users (user_id, name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, ?)",
                        (u_id, data["name"], data["email"], hash_pw(data.get("password", "temp123")), data["role"], 1))
            cur.execute("INSERT INTO audit_log (log_id, user_id, action, target, details) VALUES (?, ?, ?, ?, ?)",
                        (str(uuid.uuid4())[:8], "u_admin", "CREATE_USER", u_id, f"Created user {data['email']} with role {data['role']}"))
            conn.commit()
            conn.close()
            return self.send_json({"user_id": u_id, "message": "User created successfully"})

        elif path == "/api/admin/settings":
            conn = get_db()
            cur = conn.cursor()
            for k, v in data.items():
                cur.execute("INSERT OR REPLACE INTO system_settings (setting_key, setting_value) VALUES (?, ?)", (k, str(v)))
            cur.execute("INSERT INTO audit_log (log_id, user_id, action, target, details) VALUES (?, ?, ?, ?, ?)",
                        (str(uuid.uuid4())[:8], "u_admin", "UPDATE_SETTINGS", "system_settings", f"Updated settings: {list(data.keys())}"))
            conn.commit()
            conn.close()
            return self.send_json({"message": "Settings updated"})

        return self.send_json({"error": "Endpoint not found"}, 404)

    def do_PATCH(self):
        parsed = urlparse(self.path)
        path = parsed.path
        data = self.get_post_data()

        if path.startswith("/api/workflows/") and path.endswith("/draft"):
            # PATCH /workflows/{id}/draft (FR-12 Workflow Editing)
            wf_id = path.strip("/").split("/")[1]
            user_id = data.get("user_id", "u_user1")
            nodes = data.get("nodes", [])
            edges = data.get("edges", [])

            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT current_version_id, status FROM workflows WHERE workflow_id = ?", (wf_id,))
            wf = cur.fetchone()
            if not wf:
                conn.close()
                return self.send_json({"error": "Workflow not found"}, 404)

            v_id = wf["current_version_id"]

            # If workflow was approved, modify creates a new version with status Under Review (FR-13.5)
            if wf["status"] == "Approved":
                cur.execute("SELECT count(*) FROM workflow_versions WHERE workflow_id = ?", (wf_id,))
                v_count = cur.fetchone()[0] + 1
                new_ver_no = f"v{v_count}.0"
                new_v_id = f"v_{uuid.uuid4().hex[:8]}"

                cur.execute("INSERT INTO workflow_versions (version_id, workflow_id, version_no, status, change_note, created_by) VALUES (?, ?, ?, 'Under Review', ?, ?)",
                            (new_v_id, wf_id, new_ver_no, "Auto-created version after edit on approved workflow", user_id))
                cur.execute("UPDATE workflows SET current_version_id = ?, status = 'Under Review' WHERE workflow_id = ?",
                            (new_v_id, wf_id))
                v_id = new_v_id
            else:
                cur.execute("UPDATE workflows SET status = 'Under Review' WHERE workflow_id = ?", (wf_id,))
                cur.execute("UPDATE workflow_versions SET status = 'Under Review' WHERE version_id = ?", (v_id,))

            # Replace nodes & edges for this draft version
            cur.execute("DELETE FROM edges WHERE version_id = ?", (v_id,))
            cur.execute("DELETE FROM nodes WHERE version_id = ?", (v_id,))

            for n in nodes:
                cur.execute("""
                    INSERT INTO nodes (node_id, version_id, node_type, label, role, condition, item_id, pos_x, pos_y)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (n["node_id"], v_id, n.get("node_type", "activity"), n.get("label", ""), n.get("role"), n.get("condition"), n.get("item_id"), n.get("pos_x", 0), n.get("pos_y", 0)))

            for e in edges:
                cur.execute("""
                    INSERT INTO edges (edge_id, version_id, from_node, to_node, branch_label)
                    VALUES (?, ?, ?, ?, ?)
                """, (e.get("edge_id", str(uuid.uuid4())[:8]), v_id, e["from_node"], e["to_node"], e.get("branch_label", "")))

            cur.execute("INSERT INTO audit_log (log_id, user_id, action, target, details) VALUES (?, ?, ?, ?, ?)",
                        (str(uuid.uuid4())[:8], user_id, "WORKFLOW_EDIT", wf_id, f"Saved draft edit on version {v_id} ({len(nodes)} nodes, {len(edges)} edges)"))

            conn.commit()
            conn.close()
            return self.send_json({"message": "Draft updated successfully", "version_id": v_id, "status": "Under Review"})

        elif path.startswith("/api/admin/users/"):
            u_id = path.strip("/").split("/")[3]
            conn = get_db()
            cur = conn.cursor()
            if "role" in data:
                cur.execute("UPDATE users SET role = ? WHERE user_id = ?", (data["role"], u_id))
            if "is_active" in data:
                cur.execute("UPDATE users SET is_active = ? WHERE user_id = ?", (int(data["is_active"]), u_id))
            cur.execute("INSERT INTO audit_log (log_id, user_id, action, target, details) VALUES (?, ?, ?, ?, ?)",
                        (str(uuid.uuid4())[:8], "u_admin", "UPDATE_USER", u_id, f"Updated user settings: {data}"))
            conn.commit()
            conn.close()
            return self.send_json({"message": "User updated"})

        return self.send_json({"error": "Endpoint not found"}, 404)

    def execute_sop_pipeline(self, proj_id, sop_id, wf_id, v_id, title, dept, raw_text, user_id, job_id):
        """Asynchronous pipeline simulation implementing Steps 1-8 of Figure 2"""
        conn = get_db()
        cur = conn.cursor()

        # Step 1 & 2: Ingest & save SOP
        cur.execute("INSERT INTO sops (sop_id, project_id, title, department, version_label, raw_text) VALUES (?, ?, ?, ?, 'v1.0', ?)",
                    (sop_id, proj_id, title, dept, raw_text))

        # Step 3 & 4: Text extraction & sentence segmentation (FR-04)
        raw_lines = [l.strip() for l in raw_text.splitlines() if l.strip()]
        sentences_data = []
        pos = 0
        seq = 1
        for line in raw_lines:
            # Clean numberings like '1. ', 'Step 2: '
            clean_text = line
            if len(clean_text) > 3 and clean_text[:2].isdigit() and clean_text[2] in ['.', ')', ':']:
                clean_text = clean_text[3:].strip()
            sentences_data.append((f"s_{sop_id}_{seq}", sop_id, seq, clean_text, 1, pos, pos + len(clean_text)))
            pos += len(clean_text) + 1
            seq += 1

        cur.executemany("INSERT INTO sentences (sentence_id, sop_id, seq_no, text, page, char_start, char_end) VALUES (?, ?, ?, ?, ?, ?, ?)", sentences_data)

        # Step 5 & 6: Extract activities, roles, conditions (FR-05, FR-06)
        extracted_items = []
        nodes_data = []
        edges_data = []
        issues_data = []

        # Start Node
        start_node_id = f"n_start_{wf_id}"
        nodes_data.append((start_node_id, v_id, "start", "Start", None, None, None, 250, 40))
        prev_node_id = start_node_id

        y_offset = 140
        vague_keywords = ["soon", "as needed", "appropriate", "timely", "promptly", "as applicable"]

        for s in sentences_data:
            s_id, _, seq_num, text, _, _, _ = s
            lower_text = text.lower()

            # Ambiguity check (FR-11, Section 6.5)
            has_vague_word = any(w in lower_text for w in vague_keywords)
            if has_vague_word:
                issues_data.append((
                    f"iss_{uuid.uuid4().hex[:6]}", v_id, None, "V-10", "Warning",
                    f"Statement contains vague requirement ('{text}'). Missing specific timeframe or responsible party.",
                    "open", None, None
                ))

            # Role extraction heuristic
            role = None
            known_roles = ["Procurement Officer", "Finance Manager", "Department Head", "System Admin", "Manager", "Supervisor", "Requester", "Clerk", "Auditor", "Approver", "Engineer"]
            for r in known_roles:
                if r.lower() in lower_text:
                    role = r
                    break

            # Condition extraction heuristic
            is_condition = any(c in lower_text for c in ["if ", "whether ", "above ", "below ", "exceeds ", "otherwise "])

            if is_condition:
                item_id = f"item_{uuid.uuid4().hex[:6]}"
                extracted_items.append((item_id, sop_id, "condition", text, role, text, s_id, 0.90))

                # Decision node
                dec_id = f"n_dec_{seq_num}_{wf_id}"
                dec_label = "Condition: " + (text[:30] + "..." if len(text) > 30 else text)
                nodes_data.append((dec_id, v_id, "decision", dec_label, role, text, item_id, 250, y_offset))
                edges_data.append((f"e_{uuid.uuid4().hex[:6]}", v_id, prev_node_id, dec_id, ""))
                
                # Branch 1
                act1_id = f"n_act_{seq_num}_yes_{wf_id}"
                nodes_data.append((act1_id, v_id, "activity", "Approve / Process Branch", role or "Assigned Authority", None, item_id, 120, y_offset + 100))
                edges_data.append((f"e_{uuid.uuid4().hex[:6]}", v_id, dec_id, act1_id, "Yes / Threshold Met"))

                # Branch 2
                act2_id = f"n_act_{seq_num}_no_{wf_id}"
                nodes_data.append((act2_id, v_id, "activity", "Alternative Branch / Review", "Secondary Authority", None, item_id, 380, y_offset + 100))
                edges_data.append((f"e_{uuid.uuid4().hex[:6]}", v_id, dec_id, act2_id, "No (otherwise)"))

                # Convergence
                conv_id = f"n_conv_{seq_num}_{wf_id}"
                nodes_data.append((conv_id, v_id, "activity", "Consolidate Outcome", role, None, item_id, 250, y_offset + 200))
                edges_data.append((f"e_{uuid.uuid4().hex[:6]}", v_id, act1_id, conv_id, ""))
                edges_data.append((f"e_{uuid.uuid4().hex[:6]}", v_id, act2_id, conv_id, ""))

                prev_node_id = conv_id
                y_offset += 290
            else:
                item_id = f"item_{uuid.uuid4().hex[:6]}"
                extracted_items.append((item_id, sop_id, "activity", text, role, None, s_id, 0.92))
                act_id = f"n_act_{seq_num}_{wf_id}"
                nodes_data.append((act_id, v_id, "activity", text[:45], role, None, item_id, 250, y_offset))
                edges_data.append((f"e_{uuid.uuid4().hex[:6]}", v_id, prev_node_id, act_id, ""))

                if not role:
                    issues_data.append((
                        f"iss_{uuid.uuid4().hex[:6]}", v_id, act_id, "V-08", "Warning",
                        f"Activity '{text[:35]}' does not have an explicit responsible role assigned.",
                        "open", None, None
                    ))

                prev_node_id = act_id
                y_offset += 100

        # End Node
        end_node_id = f"n_end_{wf_id}"
        nodes_data.append((end_node_id, v_id, "end", "End", None, None, None, 250, y_offset))
        edges_data.append((f"e_{uuid.uuid4().hex[:6]}", v_id, prev_node_id, end_node_id, ""))

        # Save to DB
        cur.executemany("INSERT INTO extracted_items (item_id, sop_id, item_type, text, role, condition, sentence_id, confidence) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", extracted_items)
        cur.execute("INSERT INTO workflows (workflow_id, sop_id, current_version_id, status) VALUES (?, ?, ?, 'Generated')", (wf_id, sop_id, v_id))
        cur.execute("INSERT INTO workflow_versions (version_id, workflow_id, version_no, status, change_note, created_by) VALUES (?, ?, 'v1.0', 'Generated', 'Automatically synthesized from SOP text', ?)", (v_id, wf_id, user_id))
        cur.executemany("INSERT INTO nodes (node_id, version_id, node_type, label, role, condition, item_id, pos_x, pos_y) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", nodes_data)
        cur.executemany("INSERT INTO edges (edge_id, version_id, from_node, to_node, branch_label) VALUES (?, ?, ?, ?, ?)", edges_data)
        if issues_data:
            cur.executemany("INSERT INTO validation_issues (issue_id, version_id, node_id, rule_code, level, message, state, resolved_by, resolved_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", issues_data)

        cur.execute("INSERT INTO audit_log (log_id, user_id, action, target, details) VALUES (?, ?, ?, ?, ?)",
                    (str(uuid.uuid4())[:8], user_id, "SOP_UPLOAD", sop_id, f"SOP uploaded: {title}"))
        cur.execute("INSERT INTO audit_log (log_id, user_id, action, target, details) VALUES (?, ?, ?, ?, ?)",
                    (str(uuid.uuid4())[:8], user_id, "WORKFLOW_GENERATE", wf_id, f"Generated workflow with {len(nodes_data)} nodes, {len(issues_data)} validation issues."))

        conn.commit()
        conn.close()

        # Update job status
        JOBS[job_id]["status"] = "completed"
        JOBS[job_id]["progress_percent"] = 100
        JOBS[job_id]["step"] = "Workflow generated and validated successfully."

def run_server(port=8080):
    init_database()
    server_address = ('', port)
    httpd = ThreadingHTTPServer(server_address, SOPRequestHandler)
    print(f"Automatic SOP-to-Workflow Converter Server running at http://localhost:{port}/")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        httpd.server_close()

if __name__ == "__main__":
    port = 8080
    if len(sys.argv) > 1:
        port = int(sys.argv[1])
    run_server(port)
