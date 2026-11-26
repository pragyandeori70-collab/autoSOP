"""
Workflow Graph Synthesis Service
Ported from js/workflow-engine.js (FR-07, FR-12)
"""
import uuid
import re

class WorkflowEngineService:
    @staticmethod
    def generate_from_extraction(sop_data):
        sentences = sop_data.get("sentences", [])
        extracted_items = sop_data.get("extracted_items", [])
        ambiguities = sop_data.get("ambiguities", [])

        nodes = []
        edges = []
        edge_seq = 1

        # Start Node
        start_id = "n_start"
        nodes.append({
            "id": start_id,
            "type": "start",
            "label": "Start",
            "role": "",
            "condition": "",
            "source_sentence": "",
            "position": {"x": 360, "y": 40},
            "data": {"label": "Start", "role": "", "condition": ""}
        })

        prev_node_id = start_id
        y_pos = 140

        for index, item in enumerate(extracted_items):
            item_type = item.get("type")
            sentence_id = item.get("sentence_id")
            source_sent = next((s["text"] for s in sentences if s["id"] == sentence_id), "")

            if item_type == "condition":
                dec_id = f"n_dec_{index + 1}"
                dec_label = item["text"] if len(item["text"]) <= 32 else item["text"][:30] + "..."

                nodes.append({
                    "id": dec_id,
                    "type": "decision",
                    "label": dec_label,
                    "role": "",
                    "condition": item.get("condition") or item["text"],
                    "source_sentence": source_sent,
                    "position": {"x": 360, "y": y_pos},
                    "data": {"label": dec_label, "role": "", "condition": item.get("condition") or item["text"]}
                })

                edges.append({
                    "id": f"e_{edge_seq}",
                    "source": prev_node_id,
                    "target": dec_id,
                    "label": "",
                    "type": "smoothstep",
                    "markerEnd": {"type": "ArrowClosed"}
                })
                edge_seq += 1

                # Branches: Approval path & Alternate path
                act_yes_id = f"n_act_yes_{index + 1}"
                act_no_id = f"n_act_no_{index + 1}"
                branch_role = item.get("role") or "User"

                nodes.append({
                    "id": act_yes_id,
                    "type": "activity",
                    "label": "Condition met: continue",
                    "role": branch_role,
                    "condition": "Condition met",
                    "source_sentence": source_sent,
                    "position": {"x": 180, "y": y_pos + 110},
                    "data": {"label": "Condition met: continue", "role": branch_role, "condition": "Condition met"}
                })

                nodes.append({
                    "id": act_no_id,
                    "type": "activity",
                    "label": "Condition not met: other path",
                    "role": branch_role,
                    "condition": "Condition not met",
                    "source_sentence": source_sent,
                    "position": {"x": 540, "y": y_pos + 110},
                    "data": {"label": "Condition not met: other path", "role": branch_role, "condition": "Condition not met"}
                })

                edges.append({
                    "id": f"e_{edge_seq}",
                    "source": dec_id,
                    "target": act_yes_id,
                    "label": "Yes",
                    "type": "smoothstep",
                    "markerEnd": {"type": "ArrowClosed"}
                })
                edge_seq += 1

                edges.append({
                    "id": f"e_{edge_seq}",
                    "source": dec_id,
                    "target": act_no_id,
                    "label": "No",
                    "type": "smoothstep",
                    "markerEnd": {"type": "ArrowClosed"}
                })
                edge_seq += 1

                conv_id = f"n_conv_{index + 1}"
                nodes.append({
                    "id": conv_id,
                    "type": "activity",
                    "label": "Continue with the next step",
                    "role": branch_role,
                    "condition": "",
                    "source_sentence": source_sent,
                    "position": {"x": 360, "y": y_pos + 220},
                    "data": {"label": "Continue with the next step", "role": branch_role, "condition": ""}
                })

                edges.append({
                    "id": f"e_{edge_seq}",
                    "source": act_yes_id,
                    "target": conv_id,
                    "label": "",
                    "type": "smoothstep",
                    "markerEnd": {"type": "ArrowClosed"}
                })
                edge_seq += 1

                edges.append({
                    "id": f"e_{edge_seq}",
                    "source": act_no_id,
                    "target": conv_id,
                    "label": "",
                    "type": "smoothstep",
                    "markerEnd": {"type": "ArrowClosed"}
                })
                edge_seq += 1

                prev_node_id = conv_id
                y_pos += 310
            else:
                act_id = f"n_act_{index + 1}"
                label = item["text"] if len(item["text"]) <= 42 else item["text"][:40] + "..."
                role = item.get("role") or "User"

                nodes.append({
                    "id": act_id,
                    "type": "activity",
                    "label": label,
                    "role": role,
                    "condition": item.get("condition") or "",
                    "source_sentence": source_sent,
                    "position": {"x": 360, "y": y_pos},
                    "data": {"label": label, "role": role, "condition": item.get("condition") or ""}
                })

                edges.append({
                    "id": f"e_{edge_seq}",
                    "source": prev_node_id,
                    "target": act_id,
                    "label": "",
                    "type": "smoothstep",
                    "markerEnd": {"type": "ArrowClosed"}
                })
                edge_seq += 1

                prev_node_id = act_id
                y_pos += 110

        # End Node
        end_id = "n_end"
        nodes.append({
            "id": end_id,
            "type": "end",
            "label": "End",
            "role": "",
            "condition": "",
            "source_sentence": "",
            "position": {"x": 360, "y": y_pos},
            "data": {"label": "End", "role": "", "condition": ""}
        })

        edges.append({
            "id": f"e_{edge_seq}",
            "source": prev_node_id,
            "target": end_id,
            "label": "",
            "type": "smoothstep",
            "markerEnd": {"type": "ArrowClosed"}
        })

        return {
            "nodes": nodes,
            "edges": edges,
            "sentences": sentences,
            "extracted_items": extracted_items,
            "ambiguities": ambiguities
        }
