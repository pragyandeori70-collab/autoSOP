# autoSOP

# Automatic SOP-to-Workflow Converter v2.0 (Enterprise Web Application)

**Department of Computer Science and Engineering, Tezpur University**  
**Course:** CSMC502 – Software Engineering Lab  
**Faculty Advisor / Evaluator:** Prof. Dhruba K. Bhattacharyya  

### Project Authors & Roll Numbers
1. **Abhijit Sinha** — Roll No. `CSM25051`
2. **Meenakshi Bordoloi** — Roll No. `CSM25036`
3. **Pragyan Deori** — Roll No. `CSM25037`

---

## 🚀 Quick Start Guide

### Option 1: One-Click Windows Launchers (Recommended)
Simply double-click:
```cmd
run-app.bat
```
or in PowerShell:
```powershell
.\run-app.ps1
```
This automatically launches:
1. **Flask Backend REST API** on `http://localhost:5000`
2. **React + TypeScript (Vite) Frontend** on `http://localhost:5173`

Open **http://localhost:5173/** in any modern web browser.

---

### Option 2: Manual Terminal Commands

#### 1. Start the Flask Backend
```bash
cd backend
python run.py
```
*(Backend runs on `http://localhost:5000`)*

#### 2. Start the React Frontend
```bash
cd frontend
npm run dev
```
*(Frontend runs on `http://localhost:5173`)*

---

## 👥 Demo Login Personas (1-Click on Login Screen)

The login screen features 1-click persona buttons for academic review:

| Role | Email | Password | Name & Access Rights |
|---|---|---|---|
| **Admin** | `admin@workflow.com` | `admin123` | Prof. Dhruba K. Bhattacharyya (Full user management & audit logs) |
| **Procurement Officer** | `procurement@workflow.com` | `officer123` | Abhijit Sinha (Upload SOPs, synthesize & edit workflows) |
| **Department Head** | `depthead@workflow.com` | `head123` | Dr. Priya Sharma (Managerial review, approve/reject workflows) |
| **Finance Manager** | `finance@workflow.com` | `finance123` | Dr. Santhosh Kumar (High-value threshold review, approve/reject) |

---

## 🏗️ Modern Technology Stack

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4
- **Workflow Diagram Canvas:** `@xyflow/react` (React Flow) with custom interactive nodes
- **Backend API:** Python Flask 3.1 + SQLAlchemy + Flask-JWT-Extended + Bcrypt
- **Database:** PostgreSQL (with SQLite zero-config fallback for local development)
- **Document Processing:** `python-docx` (DOCX extraction) & `PyPDF2` (PDF extraction)
- **State Management:** Zustand + React Router v7
- **Notifications & Feedback:** `react-hot-toast` + in-app notification center

---

## 📋 Features by Phase

### Phase 1: Authentication System
- Secure JWT authentication (`/api/auth/login`, `/api/auth/register`, `/api/auth/refresh`, `/api/auth/logout`)
- Bcrypt password hashing
- Password visibility toggle & validation
- Protected routes with automatic token refresh

### Phase 2: Role-Based Access Control (RBAC)
- 4 distinct organizational roles: Admin, Procurement Officer, Department Head, Finance Manager
- Dynamic sidebar navigation filtered by role permissions
- Role badges and permission guards on API endpoints and UI routes

### Phase 3: Main Dashboard
- Real-time aggregated statistics from backend (Total SOPs, Workflows, Pending Approvals, Decisions)
- Live immutable system audit trail
- Recent SOP documents repository view
- Quick action shortcuts

### Phase 4: Sidebar & Modern Navigation
- Collapsible enterprise sidebar with role-aware item visibility
- Header with live unread notification badge, role chip, and profile dropdown
- Clean blue-and-white SaaS enterprise layout

### Phase 5: SOP Management
- Direct procedural text editor with live word and character counters
- Multi-format file uploader (.pdf, .docx, .txt) with 20 MB size validation
- Document search and department filtering

### Phase 6: Workflow Studio (React Flow)
- Interactive visual diagram powered by React Flow
- Custom node types: Start (green capsule), End (red capsule), Activity (action card with role badge), Decision (condition card)
- Live node inspector sidebar (edit labels, roles, and conditions in real-time)
- Full formal verification engine evaluating **Rules V-01 through V-11** with live Health Score meter

### Phase 7: Approval Governance
- Review queue for Department Heads & Finance Managers
- Formal Approve / Reject dialog with mandatory feedback comments
- Real-time in-app notification dispatch on status change

### Phase 8: Admin Panel
- User management table with add user, edit role, and deactivate account capabilities
- Searchable and filterable system audit logs recording all logins, creations, and decisions

---

## 🧪 Formal Verification Rules (V-01 to V-11)
The system checks every graph against 11 formal verification criteria:
- **V-01:** Start Node Integrity (exactly 1 start, no incoming transitions)
- **V-02:** End Node Existence (at least 1 designated termination point)
- **V-03:** Reachability from Start (all nodes reachable via BFS traversal)
- **V-04:** Dead-End Detection (all non-end nodes have outgoing transitions)
- **V-05:** Decision Branch Completeness (decisions have $\ge 2$ labeled branches)
- **V-06:** Complementary Condition Check (thresholds have alternative branch)
- **V-07:** Conflicting Rule Overlap detection
- **V-08:** Role Specification Check (every activity step has an assigned role)
- **V-09:** Loop Exit Guarantee (cycles have reachable exit to End)
- **V-10:** Unresolved Ambiguity Detection (flags vague terms like "soon", "appropriate")
- **V-11:** Source Sentence Traceability (links each node to source sentence)
