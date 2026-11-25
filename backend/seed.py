"""
Database Seeding Script for SOP-to-Workflow Converter
Creates tables and seeds default demo accounts with bcrypt passwords.
"""
import os
import sys
import bcrypt
from app import create_app, db
from app.models import User, SOP, Workflow, WorkflowNode, WorkflowEdge, ApprovalRequest, AuditLog

app = create_app()

def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def seed():
    with app.app_context():
        print("Creating all database tables...")
        db.create_all()

        if User.query.count() == 0:
            print("Seeding demo users...")
            users = [
                User(
                    id="u_admin",
                    name="Prof. Dhruba K. Bhattacharyya",
                    email="admin@workflow.com",
                    password_hash=hash_pw("admin123"),
                    role="Admin",
                    is_active=True
                ),
                User(
                    id="u_proc",
                    name="Abhijit Sinha",
                    email="procurement@workflow.com",
                    password_hash=hash_pw("officer123"),
                    role="Procurement Officer",
                    is_active=True
                ),
                User(
                    id="u_dept",
                    name="Dr. Priya Sharma",
                    email="depthead@workflow.com",
                    password_hash=hash_pw("head123"),
                    role="Department Head",
                    is_active=True
                ),
                User(
                    id="u_fin",
                    name="Dr. Santhosh Kumar",
                    email="finance@workflow.com",
                    password_hash=hash_pw("finance123"),
                    role="Finance Manager",
                    is_active=True
                )
            ]
            db.session.bulk_save_objects(users)
            db.session.commit()
            print("Users seeded successfully!")

        if SOP.query.count() == 0:
            print("Seeding sample SOP & Workflow...")
            raw_text = (
                "1. The Procurement Officer prepares a purchase request.\n"
                "2. If the amount is above Rs. 50,000, the request goes to the Finance Manager for approval; otherwise the Department Head approves it.\n"
                "3. Rejected requests are returned to the requester.\n"
                "4. After approval, the Procurement Officer places the order with the vendor.\n"
                "5. The request should be reviewed soon."
            )
            sop = SOP(
                id="sop_demo_01",
                owner_id="u_proc",
                title="Purchase Approval Standard Operating Procedure",
                department="Procurement & Logistics",
                version_label="v1.0",
                source_file="purchase_sop.pdf",
                raw_text=raw_text,
                status="Workflow Generated"
            )
            db.session.add(sop)
            db.session.commit()

            wf = Workflow(
                id="wf_demo_01",
                sop_id="sop_demo_01",
                created_by="u_proc",
                status="Under Review",
                current_version=1
            )
            db.session.add(wf)
            db.session.commit()

            # Seed nodes
            nodes = [
                WorkflowNode(id="n_start", workflow_id="wf_demo_01", node_type="start", label="Start", role="", pos_x=360, pos_y=40),
                WorkflowNode(id="n_prep", workflow_id="wf_demo_01", node_type="activity", label="Prepare purchase request", role="Procurement Officer", pos_x=360, pos_y=140, source_sentence="The Procurement Officer prepares a purchase request."),
                WorkflowNode(id="n_dec_amt", workflow_id="wf_demo_01", node_type="decision", label="Amount > Rs. 50,000?", role="", condition="amount > 50000", pos_x=360, pos_y=250),
                WorkflowNode(id="n_fin_appr", workflow_id="wf_demo_01", node_type="activity", label="Finance Manager Approval", role="Finance Manager", pos_x=180, pos_y=360),
                WorkflowNode(id="n_dept_appr", workflow_id="wf_demo_01", node_type="activity", label="Department Head Approval", role="Department Head", pos_x=540, pos_y=360),
                WorkflowNode(id="n_dec_stat", workflow_id="wf_demo_01", node_type="decision", label="Approved or Rejected?", role="", condition="Approved or Rejected", pos_x=360, pos_y=470),
                WorkflowNode(id="n_order", workflow_id="wf_demo_01", node_type="activity", label="Place order with vendor", role="Procurement Officer", pos_x=180, pos_y=580),
                WorkflowNode(id="n_return", workflow_id="wf_demo_01", node_type="activity", label="Return request to requester", role="Procurement Officer", pos_x=540, pos_y=580),
                WorkflowNode(id="n_end_success", workflow_id="wf_demo_01", node_type="end", label="End (Fulfilled)", role="", pos_x=180, pos_y=690),
                WorkflowNode(id="n_end_rej", workflow_id="wf_demo_01", node_type="end", label="End (Rejected)", role="", pos_x=540, pos_y=690)
            ]
            db.session.bulk_save_objects(nodes)

            # Seed edges
            edges = [
                WorkflowEdge(id="e_1", workflow_id="wf_demo_01", source="n_start", target="n_prep", label=""),
                WorkflowEdge(id="e_2", workflow_id="wf_demo_01", source="n_prep", target="n_dec_amt", label=""),
                WorkflowEdge(id="e_3", workflow_id="wf_demo_01", source="n_dec_amt", target="n_fin_appr", label="Yes (> 50,000)"),
                WorkflowEdge(id="e_4", workflow_id="wf_demo_01", source="n_dec_amt", target="n_dept_appr", label="No (<= 50,000)"),
                WorkflowEdge(id="e_5", workflow_id="wf_demo_01", source="n_fin_appr", target="n_dec_stat", label=""),
                WorkflowEdge(id="e_6", workflow_id="wf_demo_01", source="n_dept_appr", target="n_dec_stat", label=""),
                WorkflowEdge(id="e_7", workflow_id="wf_demo_01", source="n_dec_stat", target="n_order", label="Approved"),
                WorkflowEdge(id="e_8", workflow_id="wf_demo_01", source="n_dec_stat", target="n_return", label="Rejected"),
                WorkflowEdge(id="e_9", workflow_id="wf_demo_01", source="n_order", target="n_end_success", label=""),
                WorkflowEdge(id="e_10", workflow_id="wf_demo_01", source="n_return", target="n_end_rej", label="")
            ]
            db.session.bulk_save_objects(edges)

            # Seed an approval request
            appr = ApprovalRequest(
                id="req_demo_01",
                workflow_id="wf_demo_01",
                requested_by="u_proc",
                status="Pending",
                comments="Please review and approve the purchase workflow before vendor placement."
            )
            db.session.add(appr)

            # Seed audit log
            log = AuditLog(
                user_id="u_admin",
                action="SYSTEM_INIT",
                target="Database",
                details="Initial demo data loaded."
            )
            db.session.add(log)
            db.session.commit()
            print("Sample SOP, Workflow, and Approval seeded!")

        print("Database ready!")

if __name__ == "__main__":
    seed()
