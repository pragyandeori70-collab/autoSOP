"""
SQLAlchemy Models — SOP Workflow Converter
Maps to PostgreSQL tables (Phase 10 — Section 7.2 of Architecture Report)
"""
import uuid
from datetime import datetime
from app import db


def gen_uuid():
    return str(uuid.uuid4())


# ── Users ──────────────────────────────────────────────────────────────────────
class User(db.Model):
    __tablename__ = "users"

    id           = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name         = db.Column(db.String(120), nullable=False)
    email        = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash= db.Column(db.Text, nullable=False)
    role         = db.Column(db.String(40), nullable=False, default="User")
    # Roles: User (general user) | Admin (administrator)
    is_active    = db.Column(db.Boolean, nullable=False, default=True)
    avatar_url   = db.Column(db.Text, nullable=True)
    last_login   = db.Column(db.DateTime, nullable=True)
    created_at   = db.Column(db.DateTime, default=datetime.utcnow)

    # Relationships
    sops         = db.relationship("SOP",  back_populates="owner", lazy="dynamic")
    audit_logs   = db.relationship("AuditLog", back_populates="user", lazy="dynamic")
    notifications= db.relationship("Notification", back_populates="user", lazy="dynamic")

    def to_dict(self, include_sensitive=False):
        d = {
            "id":         self.id,
            "name":       self.name,
            "email":      self.email,
            "role":       self.role,
            "is_active":  self.is_active,
            "avatar_url": self.avatar_url,
            "last_login": self.last_login.isoformat() if self.last_login else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        return d


# ── SOP Documents ──────────────────────────────────────────────────────────────
class SOP(db.Model):
    __tablename__ = "sops"

    id            = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    owner_id      = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    project_id    = db.Column(db.String(36), db.ForeignKey("projects.id"), nullable=True)
    title         = db.Column(db.String(200), nullable=False)
    department    = db.Column(db.String(100), nullable=True)
    version_label = db.Column(db.String(20), default="v1.0")
    source_file   = db.Column(db.Text, nullable=True)   # original filename
    raw_text      = db.Column(db.Text, nullable=False)
    status        = db.Column(db.String(30), default="Draft")
    # Status: Draft | Processed | Workflow Generated
    created_at    = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at    = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    is_deleted    = db.Column(db.Boolean, default=False)

    owner         = db.relationship("User", back_populates="sops")
    project       = db.relationship("Project", back_populates="sops")
    workflows     = db.relationship("Workflow", back_populates="sop", lazy="dynamic")

    def to_dict(self):
        return {
            "id":            self.id,
            "project_id":    self.project_id,
            "owner_id":      self.owner_id,
            "owner_name":    self.owner.name if self.owner else None,
            "title":         self.title,
            "department":    self.department,
            "version_label": self.version_label,
            "source_file":   self.source_file,
            "status":        self.status,
            "word_count":    len(self.raw_text.split()) if self.raw_text else 0,
            "created_at":    self.created_at.isoformat() if self.created_at else None,
            "updated_at":    self.updated_at.isoformat() if self.updated_at else None,
        }

    def to_dict_full(self):
        d = self.to_dict()
        d["raw_text"] = self.raw_text
        return d


# ── Workflows ──────────────────────────────────────────────────────────────────
class Workflow(db.Model):
    __tablename__ = "workflows"

    id              = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    sop_id          = db.Column(db.String(36), db.ForeignKey("sops.id"), nullable=False)
    created_by      = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    status          = db.Column(db.String(30), default="Generated")
    # Status: Generated | Under Review | Approved | Rejected
    current_version = db.Column(db.Integer, default=1)
    ambiguities     = db.Column(db.Text, nullable=True)   # JSON list from the parser
    created_at      = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at      = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    sop             = db.relationship("SOP", back_populates="workflows")
    creator         = db.relationship("User", foreign_keys=[created_by])
    nodes           = db.relationship("WorkflowNode", back_populates="workflow",
                                      cascade="all, delete-orphan", lazy="dynamic")
    edges           = db.relationship("WorkflowEdge", back_populates="workflow",
                                      cascade="all, delete-orphan", lazy="dynamic")
    approval_requests = db.relationship("ApprovalRequest", back_populates="workflow",
                                        lazy="dynamic")

    def to_dict(self):
        return {
            "id":              self.id,
            "sop_id":          self.sop_id,
            "sop_title":       self.sop.title if self.sop else None,
            "project_id":      self.sop.project_id if self.sop else None,
            "project_name":    self.sop.project.name if self.sop and self.sop.project else None,
            "created_by":      self.created_by,
            "creator_name":    self.creator.name if self.creator else None,
            "status":          self.status,
            "current_version": self.current_version,
            "node_count":      self.nodes.count(),
            "created_at":      self.created_at.isoformat() if self.created_at else None,
            "updated_at":      self.updated_at.isoformat() if self.updated_at else None,
        }

    def to_dict_full(self):
        d = self.to_dict()
        d["nodes"] = [n.to_dict() for n in self.nodes.all()]
        d["edges"] = [e.to_dict() for e in self.edges.all()]
        return d


# ── Workflow Nodes ─────────────────────────────────────────────────────────────
class WorkflowNode(db.Model):
    __tablename__ = "workflow_nodes"

    id          = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    workflow_id = db.Column(db.String(36), db.ForeignKey("workflows.id"), nullable=False)
    node_type   = db.Column(db.String(20), nullable=False)
    # node_type: start | end | activity | decision
    label       = db.Column(db.String(200), nullable=False)
    role        = db.Column(db.String(100), nullable=True)
    condition   = db.Column(db.Text, nullable=True)
    source_sentence = db.Column(db.Text, nullable=True)  # traceability (FR-09)
    pos_x       = db.Column(db.Float, default=0)
    pos_y       = db.Column(db.Float, default=0)
    version     = db.Column(db.Integer, default=1)

    workflow    = db.relationship("Workflow", back_populates="nodes")

    def to_dict(self):
        return {
            "id":        self.id,
            "type":      self.node_type,
            "label":     self.label,
            "role":      self.role,
            "condition": self.condition,
            "source_sentence": self.source_sentence,
            "position":  {"x": self.pos_x, "y": self.pos_y},
            "version":   self.version,
            # React Flow expects data field
            "data":      {"label": self.label, "role": self.role, "condition": self.condition},
        }


# ── Workflow Edges ─────────────────────────────────────────────────────────────
class WorkflowEdge(db.Model):
    __tablename__ = "workflow_edges"

    id          = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    workflow_id = db.Column(db.String(36), db.ForeignKey("workflows.id"), nullable=False)
    source      = db.Column(db.String(36), nullable=False)   # from node id
    target      = db.Column(db.String(36), nullable=False)   # to node id
    label       = db.Column(db.String(100), nullable=True)
    version     = db.Column(db.Integer, default=1)

    workflow    = db.relationship("Workflow", back_populates="edges")

    def to_dict(self):
        return {
            "id":     self.id,
            "source": self.source,
            "target": self.target,
            "label":  self.label,
            # React Flow edge fields
            "type":   "smoothstep",
            "markerEnd": {"type": "ArrowClosed"},
        }


# ── Approval Requests ──────────────────────────────────────────────────────────
class ApprovalRequest(db.Model):
    __tablename__ = "approval_requests"

    id            = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    workflow_id   = db.Column(db.String(36), db.ForeignKey("workflows.id"), nullable=False)
    requested_by  = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    assigned_to   = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=True)
    status        = db.Column(db.String(20), default="Pending")
    # Status: Pending | Approved | Rejected
    comments      = db.Column(db.Text, nullable=True)
    created_at    = db.Column(db.DateTime, default=datetime.utcnow)
    resolved_at   = db.Column(db.DateTime, nullable=True)

    workflow      = db.relationship("Workflow", back_populates="approval_requests")
    requester     = db.relationship("User", foreign_keys=[requested_by])
    assignee      = db.relationship("User", foreign_keys=[assigned_to])

    def to_dict(self):
        return {
            "id":              self.id,
            "workflow_id":     self.workflow_id,
            "workflow_status": self.workflow.status if self.workflow else None,
            "sop_title":       self.workflow.sop.title if self.workflow and self.workflow.sop else None,
            "requested_by":    self.requested_by,
            "requester_name":  self.requester.name if self.requester else None,
            "assigned_to":     self.assigned_to,
            "assignee_name":   self.assignee.name if self.assignee else None,
            "status":          self.status,
            "comments":        self.comments,
            "created_at":      self.created_at.isoformat() if self.created_at else None,
            "resolved_at":     self.resolved_at.isoformat() if self.resolved_at else None,
        }


# ── Notifications ──────────────────────────────────────────────────────────────
class Notification(db.Model):
    __tablename__ = "notifications"

    id         = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    user_id    = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    type       = db.Column(db.String(50), nullable=False)
    # type: approval_request | approval_decision | comment | system
    message    = db.Column(db.Text, nullable=False)
    link       = db.Column(db.Text, nullable=True)
    is_read    = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user       = db.relationship("User", back_populates="notifications")

    def to_dict(self):
        return {
            "id":         self.id,
            "type":       self.type,
            "message":    self.message,
            "link":       self.link,
            "is_read":    self.is_read,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ── Audit Log ──────────────────────────────────────────────────────────────────
class AuditLog(db.Model):
    __tablename__ = "audit_log"

    id         = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    user_id    = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    action     = db.Column(db.String(60), nullable=False)
    target     = db.Column(db.String(200), nullable=True)
    details    = db.Column(db.Text, nullable=True)
    ip_address = db.Column(db.String(45), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user       = db.relationship("User", back_populates="audit_logs")

    def to_dict(self):
        return {
            "id":         self.id,
            "user_id":    self.user_id,
            "user_name":  self.user.name if self.user else "Unknown",
            "user_role":  self.user.role if self.user else None,
            "action":     self.action,
            "target":     self.target,
            "details":    self.details,
            "ip_address": self.ip_address,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }



# ── Projects ───────────────────────────────────────────────────────────────────
class Project(db.Model):
    __tablename__ = "projects"

    id          = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    owner_id    = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    name        = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, nullable=True)
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at  = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    owner = db.relationship("User", foreign_keys=[owner_id])
    sops  = db.relationship("SOP", back_populates="project", lazy="dynamic")

    def to_dict(self):
        return {
            "id":          self.id,
            "name":        self.name,
            "description": self.description or "",
            "sop_count":   self.sops.filter_by(is_deleted=False).count(),
            "created_at":  self.created_at.isoformat() if self.created_at else None,
            "updated_at":  self.updated_at.isoformat() if self.updated_at else None,
        }


# ── Workflow versions (one snapshot per edit) ──────────────────────────────────
class WorkflowVersion(db.Model):
    __tablename__ = "workflow_versions"

    id          = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    workflow_id = db.Column(db.String(36), db.ForeignKey("workflows.id"), nullable=False, index=True)
    version     = db.Column(db.Integer, nullable=False)
    summary     = db.Column(db.String(255), nullable=False)
    snapshot    = db.Column(db.Text, nullable=False)   # JSON {nodes, edges}
    created_by  = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=True)
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            "version":    self.version,
            "summary":    self.summary,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ── What the user decided about each warning ───────────────────────────────────
class IssueDecision(db.Model):
    __tablename__ = "issue_decisions"
    __table_args__ = (db.UniqueConstraint("workflow_id", "issue_key"),)

    id          = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    workflow_id = db.Column(db.String(36), db.ForeignKey("workflows.id"), nullable=False, index=True)
    issue_key   = db.Column(db.String(160), nullable=False)
    decision    = db.Column(db.String(20), nullable=False)   # fixed | kept | rejected
    decided_by  = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=True)
    decided_at  = db.Column(db.DateTime, default=datetime.utcnow)


# ── System settings (administrator) ────────────────────────────────────────────
class SystemSetting(db.Model):
    __tablename__ = "system_settings"

    key        = db.Column(db.String(60), primary_key=True)
    value      = db.Column(db.Text, nullable=False)   # JSON encoded
    updated_by = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=True)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow)
