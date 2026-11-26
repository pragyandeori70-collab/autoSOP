# AutoSOP — Automatic SOP-to-Workflow Converter

**Department of Computer Science and Engineering, Tezpur University**  
**Course:** CSMC502 – Software Engineering Lab  

### Project Authors & Roll Numbers
1. **Abhijit Sinha** — Roll No. `CSM25051`
2. **Meenakshi Bordoloi** — Roll No. `CSM25036`
3. **Pragyan Deori** — Roll No. `CSM25037`

---

## 📖 Overview

**AutoSOP** is a full-stack web application that automatically transforms unstructured or semi-structured Standard Operating Procedures (SOPs) into interactive, formally verified flowcharts. Users organize their work into projects, upload SOP documents (`.pdf`, `.docx`, `.txt`) or paste procedural steps directly, and immediately receive a synthesized visual workflow diagram that they can edit, validate against 11 formal verification rules, simulate with automated path scenarios, track across immutable version snapshots, and export as JSON, SVG, or a comprehensive Microsoft Word (`.docx`) report.

---

## 🚀 Quick Start Guide

### Option 1: One-Click Windows Launchers (Recommended)
Double-click from the root project folder:
```cmd
run-app.bat
```
or run in PowerShell:
```powershell
.\run-app.ps1
```
This automatically launches:
1. **Flask Backend REST API** on `http://localhost:5000`
2. **React + TypeScript (Vite) Frontend** on `http://localhost:5173`

Open **http://localhost:5173/** in your web browser.

---

### Option 2: Manual Terminal Setup & Launch

#### 1. Start the Flask Backend
```bash
cd backend
pip install -r requirements.txt
python run.py
```
*(Backend runs on `http://localhost:5000` and automatically bootstraps the database and default accounts on startup.)*

#### 2. Start the React Frontend
```bash
cd frontend
npm install
npm run dev
```
*(Frontend runs on `http://localhost:5173`)*

---

## 🔐 Default Login Credentials

| Role | Email | Password | Landing Page |
|---|---|---|---|
| **General User** | `user@workflow.com` | `user12345` | `/projects` |
| **Administrator** | `admin@workflow.com` | `admin123` | `/admin/users` |

*(New general user accounts can also be created directly from the `/register` screen or by an Administrator in `/admin/users`.)*

---

## 🏗️ Technology Stack

- **Frontend:** React 19 + TypeScript + Vite 8 + React Router v7
- **Flowchart Canvas:** `@xyflow/react` (React Flow v13) with custom editorial node components (`Start`, `End`, `Activity`, `Decision`) and light/dark paper themes
- **State Management:** Zustand (`authStore`, `themeStore`) + Axios client with live role-sync headers (`X-User-Role`)
- **Backend API:** Python Flask 3.1 + Flask-SQLAlchemy + Flask-Migrate + Flask-JWT-Extended + Bcrypt
- **Database:** SQLite (`dev.db` zero-config local default) / PostgreSQL (`DATABASE_URL`)
- **Document & Export Engine:** `PyPDF2` (PDF text extraction) + `python-docx` (DOCX text extraction & formatted Word report generation) + custom SVG vector diagram renderer

---

## ✨ Key Features

### 1. Authentication & Role-Based Access Control (RBAC)
- **JWT Session Management:** Configurable session lifetime controlled by the Administrator's session timeout setting, plus server-side token revocation on sign-out.
- **Two Strict Organizational Roles (`User` & `Admin`):**
  - **General Users** work exclusively within their own private projects and flowcharts.
  - **Administrators** manage accounts, system parameters, and audit trails without access to any user's SOP documents or workflows.
- **Instant Role & Status Enforcement:** Every API response carries an `X-User-Role` header and checks account status live against the database, ensuring role changes or account deactivations take effect on the very next request.

### 2. Project & SOP Document Ingestion
- **Project Workspaces:** Users group related SOPs and their generated flowcharts into dedicated projects (`/projects`).
- **Dual Input Modes:**
  - **Paste Text:** Directly enter or paste numbered/bulleted procedural steps.
  - **File Upload:** Upload `.pdf`, `.docx`, or `.txt` files validated against the Administrator-configured upload size limit.
- **Automated NLP & Rule-Based Synthesis:**
  - Strips document headers, footers, page markers, and table noise.
  - Extracts responsible actors/roles, action steps, conditional branches (`if`, `whether`, `when`, `otherwise`), and numerical thresholds.
  - Flags vague phrasing (e.g., *"soon"*, *"appropriate"*, *"timely"*) and steps falling below the configured extraction confidence threshold.

### 3. Interactive Flowchart Studio (`/flowchart/:workflowId`)
- **Visual Diagram Editor:** Drag-and-drop canvas powered by React Flow with custom `Start` (pill), `End` (pill), `Step / Activity` (card with responsible role), and `Decision` (diamond polygon) boxes.
- **Live Graph Editing:** Add, edit, or delete boxes and connecting arrows (`+ Step`, `+ Decision`, `+ Start`, `+ End`), update role assignments and branch conditions, and reposition boxes seamlessly.
- **Automatic Version Snapshots (`Versions` Tab):** Every structural or text edit automatically increments the workflow version and stores a full JSON snapshot. Older versions can be inspected on the canvas in read-only mode at any time.
- **Warning Triage (`Checks` Tab):** Review validation errors and warnings directly alongside the canvas. Clicking an issue highlights the offending node, and warnings can be marked as **Fixed**, **Keep as is**, or **Reject**.
- **Automated Path Testing (`Scenarios` Tab):** Performs a depth-first traversal across every decision branch from `Start` to `End` (up to 24 routes) to verify whether all execution paths terminate cleanly or get stuck in dead ends/loops.
- **Multi-Format Export (`Export ▾`):** Once all blocking errors are resolved, export the workflow as:
  - **JSON Data (`.json`):** Full graph, verification checks, and version history.
  - **SVG Diagram (`.svg`):** Standalone publication-ready vector flowchart.
  - **Word Report (`.docx`):** Formatted document containing steps table, transitions, check results, test scenarios, and version history.

### 4. Administration & Governance (`/admin/*`)
- **User Management (`/admin/users`):** Create users with auto-generated passwords, switch roles between `General user` and `Administrator`, reset passwords, deactivate accounts, or permanently delete accounts and their associated records.
- **System Settings (`/admin/settings`):** Configure maximum upload file size (`1–100 MB`), session timeout (`5–1440 minutes`), LLM service selection (`none`, `gemini`, `openai`, `local`), and parser confidence threshold (`0.00–1.00`).
- **Immutable Audit Log (`/admin/audit`):** Filterable log tracking `LOGIN`, `LOGOUT`, `UPLOAD`, `EXPORT`, `ROLE_CHANGE`, `SETTING_CHANGE`, `USER_CREATE`, `USER_DEACTIVATE`, `USER_DELETE`, and `PASSWORD_RESET` events with timestamps and user attribution.

---

## 🧪 Formal Verification Rules (V-01 to V-11)

Every workflow is continuously checked against 11 formal verification criteria (`backend/app/services/validator.py`):

| Rule Code | Rule Name | Default Severity | Description |
|---|---|---|---|
| **V-01** | Start Node Integrity | `Error` | Workflow must contain a `Start` node with zero incoming transitions. |
| **V-02** | End Node Existence | `Error` | Workflow must contain at least one designated `End` termination node. |
| **V-03** | Start Reachability | `Error` | Every node in the flowchart must be reachable from `Start` via directed traversal. |
| **V-04** | Dead-end Node Detection | `Error` | Every non-`End` node must have at least one outgoing transition arrow. |
| **V-05** | Decision Branch Completeness | `Error` / `Warning` | Decision nodes must branch into at least 2 outgoing paths (`Error`), and all outgoing branches should be labeled (`Warning`). |
| **V-06** | Complementary Condition Check | `Warning` | Threshold conditions (`>`, `above`, `exceeds`) must include an explicit complementary (`otherwise` / `no` / `<=`) branch. |
| **V-07** | Conflicting Rule Overlap | `Warning` | Detects overlapping or contradictory conditional branches. |
| **V-08** | Role Specification Check | `Warning` | Every activity step should specify a responsible role or actor. |
| **V-09** | Loop Exit Guarantee | `Warning` | Cyclic paths must maintain a valid exit path leading to an `End` node. |
| **V-10** | Unresolved Ambiguity | `Warning` | Flags vague temporal/qualitative terms or sentences below the parser confidence threshold. |
| **V-11** | Source Sentence Traceability | `Info` | Tracks whether an activity node is linked to its originating SOP sentence or was added manually. |

---

## 📁 Project Structure

```text
sop-workflow-converter/
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   │   ├── admin.py          # User management, system settings & audit log endpoints
│   │   │   ├── auth.py           # Login, register, refresh, logout & profile endpoints
│   │   │   ├── projects.py       # Project CRUD & SOP file/text upload endpoints
│   │   │   └── workflows.py      # Flowchart editing, checks, scenarios, versions & export
│   │   ├── services/
│   │   │   ├── exporters.py      # SVG diagram & Word (.docx) report generators
│   │   │   ├── flow_service.py   # Workflow synthesis, version snapshots & check runner
│   │   │   ├── parser.py         # NLP & rule-based SOP sentence/role/condition extractor
│   │   │   ├── scenarios.py      # Automated Start-to-End path scenario simulator
│   │   │   ├── validator.py      # Formal verification engine (Rules V-01 to V-11)
│   │   │   └── workflow_engine.py# Graph layout & node/edge synthesis engine
│   │   ├── __init__.py           # Flask application factory & JWT/CORS setup
│   │   ├── bootstrap.py          # Auto-migrations & default account provisioning
│   │   ├── models.py             # SQLAlchemy models (User, Project, SOP, Workflow, etc.)
│   │   └── utils.py              # Auth decorators, settings helpers & audit logger
│   ├── requirements.txt          # Python backend dependencies
│   └── run.py                    # Flask development server entry point
├── frontend/
│   ├── src/
│   │   ├── api/                  # Axios HTTP client & authenticated file downloader
│   │   ├── components/
│   │   │   ├── auth/             # Role-aware ProtectedRoute guard
│   │   │   ├── layout/           # Top navigation bar & AppLayout
│   │   │   ├── ui/               # Reusable Modal dialog
│   │   │   └── workflow/         # Custom React Flow nodes & sidebar panels
│   │   ├── pages/
│   │   │   ├── LoginPage.tsx     # Sign-in page with theme toggle
│   │   │   ├── RegisterPage.tsx  # Self-registration page
│   │   │   ├── ProfilePage.tsx   # User profile editor
│   │   │   ├── ProjectsPage.tsx  # User projects list & creation
│   │   │   ├── ProjectPage.tsx   # Project SOPs list & paste/file upload form
│   │   │   ├── FlowPage.tsx      # Interactive React Flow studio & verification tabs
│   │   │   ├── AdminUsersPage.tsx    # Admin user management
│   │   │   ├── AdminSettingsPage.tsx # Admin parser & system limits configuration
│   │   │   └── AdminAuditPage.tsx    # Admin filterable system audit trail
│   │   ├── store/                # Zustand authStore & themeStore
│   │   ├── types/                # TypeScript interfaces
│   │   ├── App.tsx               # Application router
│   │   └── index.css             # Warm paper & dark theme design system
│   ├── package.json
│   └── vite.config.ts
├── run-app.bat                   # One-click Windows Batch launcher
├── run-app.ps1                   # One-click PowerShell launcher
└── README.md
```
