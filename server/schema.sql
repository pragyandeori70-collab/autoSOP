-- Automatic SOP-to-Workflow Converter Database Schema
-- Corresponds to Section 7.2 (Main Tables) of the Software Architecture Report

CREATE TABLE IF NOT EXISTS users (
    user_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('General User', 'Reviewer / Approver', 'Administrator')),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS projects (
    project_id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(owner_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS sops (
    sop_id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    title TEXT NOT NULL,
    department TEXT,
    version_label TEXT DEFAULT 'v1.0',
    source_file_ref TEXT,
    raw_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(project_id) REFERENCES projects(project_id)
);

CREATE TABLE IF NOT EXISTS sentences (
    sentence_id TEXT PRIMARY KEY,
    sop_id TEXT NOT NULL,
    seq_no INTEGER NOT NULL,
    text TEXT NOT NULL,
    page INTEGER DEFAULT 1,
    char_start INTEGER NOT NULL,
    char_end INTEGER NOT NULL,
    FOREIGN KEY(sop_id) REFERENCES sops(sop_id)
);

CREATE TABLE IF NOT EXISTS extracted_items (
    item_id TEXT PRIMARY KEY,
    sop_id TEXT NOT NULL,
    item_type TEXT NOT NULL CHECK(item_type IN ('activity', 'role', 'condition', 'rule', 'approval')),
    text TEXT NOT NULL,
    role TEXT,
    condition TEXT,
    sentence_id TEXT,
    confidence REAL DEFAULT 0.90,
    FOREIGN KEY(sop_id) REFERENCES sops(sop_id),
    FOREIGN KEY(sentence_id) REFERENCES sentences(sentence_id)
);

CREATE TABLE IF NOT EXISTS workflows (
    workflow_id TEXT PRIMARY KEY,
    sop_id TEXT NOT NULL,
    current_version_id TEXT,
    status TEXT NOT NULL DEFAULT 'Generated' CHECK(status IN ('Generated', 'Under Review', 'Approved')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(sop_id) REFERENCES sops(sop_id)
);

CREATE TABLE IF NOT EXISTS workflow_versions (
    version_id TEXT PRIMARY KEY,
    workflow_id TEXT NOT NULL,
    version_no TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('Generated', 'Under Review', 'Approved')),
    change_note TEXT,
    created_by TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(workflow_id) REFERENCES workflows(workflow_id),
    FOREIGN KEY(created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS nodes (
    node_id TEXT PRIMARY KEY,
    version_id TEXT NOT NULL,
    node_type TEXT NOT NULL CHECK(node_type IN ('start', 'end', 'activity', 'decision')),
    label TEXT NOT NULL,
    role TEXT,
    condition TEXT,
    item_id TEXT,
    pos_x REAL DEFAULT 0,
    pos_y REAL DEFAULT 0,
    FOREIGN KEY(version_id) REFERENCES workflow_versions(version_id),
    FOREIGN KEY(item_id) REFERENCES extracted_items(item_id)
);

CREATE TABLE IF NOT EXISTS edges (
    edge_id TEXT PRIMARY KEY,
    version_id TEXT NOT NULL,
    from_node TEXT NOT NULL,
    to_node TEXT NOT NULL,
    branch_label TEXT,
    FOREIGN KEY(version_id) REFERENCES workflow_versions(version_id),
    FOREIGN KEY(from_node) REFERENCES nodes(node_id),
    FOREIGN KEY(to_node) REFERENCES nodes(node_id)
);

CREATE TABLE IF NOT EXISTS validation_issues (
    issue_id TEXT PRIMARY KEY,
    version_id TEXT NOT NULL,
    node_id TEXT,
    rule_code TEXT NOT NULL,
    level TEXT NOT NULL CHECK(level IN ('Error', 'Warning', 'Info')),
    message TEXT NOT NULL,
    state TEXT NOT NULL DEFAULT 'open' CHECK(state IN ('open', 'resolved', 'rejected', 'kept')),
    resolved_by TEXT,
    resolved_at TIMESTAMP,
    FOREIGN KEY(version_id) REFERENCES workflow_versions(version_id),
    FOREIGN KEY(node_id) REFERENCES nodes(node_id)
);

CREATE TABLE IF NOT EXISTS audit_log (
    log_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    action TEXT NOT NULL,
    target TEXT NOT NULL,
    details TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS system_settings (
    setting_key TEXT PRIMARY KEY,
    setting_value TEXT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
