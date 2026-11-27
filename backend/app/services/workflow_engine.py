"""
Workflow Graph Synthesis Service
Ported from js/workflow-engine.js (FR-07, FR-12)
"""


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

        prev_node_ids = [(start_id, "")]
        terminal_node_ids = []
        y_pos = 140

        for index, item in enumerate(extracted_items):
            item_type = item.get("type")
            sentence_id = item.get("sentence_id")
            source_sent = next((s["text"] for s in sentences if s["id"] == sentence_id), "")

            if item_type == "condition":
                dec_id = f"n_dec_{index + 1}"
                raw_dec_label = item.get("text") or "Decision?"
                dec_label = raw_dec_label if len(raw_dec_label) <= 34 else raw_dec_label[:32] + "…"
                cond_str = item.get("condition") or raw_dec_label

                nodes.append({
                    "id": dec_id,
                    "type": "decision",
                    "label": dec_label,
                    "role": "",
                    "condition": cond_str,
                    "source_sentence": source_sent,
                    "position": {"x": 360, "y": y_pos},
                    "data": {"label": dec_label, "role": "", "condition": cond_str}
                })

                for prev_id, edge_lbl in prev_node_ids:
                    edges.append({
                        "id": f"e_{edge_seq}",
                        "source": prev_id,
                        "target": dec_id,
                        "label": edge_lbl,
                        "type": "smoothstep",
                        "markerEnd": {"type": "ArrowClosed"}
                    })
                    edge_seq += 1

                # Left ("Yes" / Primary) and Right ("No" / Alternative) branches
                act_yes_id = f"n_act_yes_{index + 1}"
                yes_label = item.get("yes_label") or "Condition met: continue"
                yes_role = item.get("yes_role") or item.get("role") or ""
                yes_edge = item.get("yes_edge") or "Yes"

                if item.get("single_branch"):
                    # Only one branch was specified in the SOP text -> triggers V-05 & V-06 until user adds the missing 'No / Otherwise' branch!
                    nodes.append({
                        "id": act_yes_id,
                        "type": "activity",
                        "label": yes_label,
                        "role": yes_role,
                        "condition": yes_edge,
                        "source_sentence": source_sent,
                        "position": {"x": 360, "y": y_pos + 125},
                        "data": {"label": yes_label, "role": yes_role, "condition": yes_edge}
                    })
                    edges.append({
                        "id": f"e_{edge_seq}",
                        "source": dec_id,
                        "target": act_yes_id,
                        "label": yes_edge,
                        "type": "smoothstep",
                        "markerEnd": {"type": "ArrowClosed"}
                    })
                    edge_seq += 1
                    prev_node_ids = [(act_yes_id, "")]
                    y_pos += 240
                    continue

                act_no_id = f"n_act_no_{index + 1}"
                no_label = item.get("no_label") or "Condition not met: other path"
                no_role = item.get("no_role") or item.get("role") or ""
                no_edge = item.get("no_edge") or "No"

                nodes.append({
                    "id": act_yes_id,
                    "type": "activity",
                    "label": yes_label,
                    "role": yes_role,
                    "condition": yes_edge,
                    "source_sentence": source_sent,
                    "position": {"x": 180, "y": y_pos + 125},
                    "data": {"label": yes_label, "role": yes_role, "condition": yes_edge}
                })

                nodes.append({
                    "id": act_no_id,
                    "type": "activity",
                    "label": no_label,
                    "role": no_role,
                    "condition": no_edge,
                    "source_sentence": source_sent,
                    "position": {"x": 540, "y": y_pos + 125},
                    "data": {"label": no_label, "role": no_role, "condition": no_edge}
                })

                edges.append({
                    "id": f"e_{edge_seq}",
                    "source": dec_id,
                    "target": act_yes_id,
                    "label": yes_edge,
                    "type": "smoothstep",
                    "markerEnd": {"type": "ArrowClosed"}
                })
                edge_seq += 1

                edges.append({
                    "id": f"e_{edge_seq}",
                    "source": dec_id,
                    "target": act_no_id,
                    "label": no_edge,
                    "type": "smoothstep",
                    "markerEnd": {"type": "ArrowClosed"}
                })
                edge_seq += 1

                # If the "No / Rejected" branch is a terminal rejection/return, only the Approved/Yes branch continues to subsequent steps while the Rejected branch terminates at End
                if item.get("no_terminates") and index < len(extracted_items) - 1:
                    prev_node_ids = [(act_yes_id, "")]
                    terminal_node_ids.append((act_no_id, ""))
                else:
                    prev_node_ids = [(act_yes_id, ""), (act_no_id, "")]
                y_pos += 240
            else:
                act_id = f"n_act_{index + 1}"
                raw_label = item.get("text") or "Step"
                label = raw_label if len(raw_label) <= 46 else raw_label[:44] + "…"
                role = item.get("role") or ""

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

                for prev_id, edge_lbl in prev_node_ids:
                    edges.append({
                        "id": f"e_{edge_seq}",
                        "source": prev_id,
                        "target": act_id,
                        "label": edge_lbl,
                        "type": "smoothstep",
                        "markerEnd": {"type": "ArrowClosed"}
                    })
                    edge_seq += 1

                prev_node_ids = [(act_id, "")]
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

        for prev_id, edge_lbl in prev_node_ids + terminal_node_ids:
            edges.append({
                "id": f"e_{edge_seq}",
                "source": prev_id,
                "target": end_id,
                "label": edge_lbl,
                "type": "smoothstep",
                "markerEnd": {"type": "ArrowClosed"}
            })
            edge_seq += 1

        return {
            "nodes": nodes,
            "edges": edges,
            "sentences": sentences,
            "extracted_items": extracted_items,
            "ambiguities": ambiguities
        }
