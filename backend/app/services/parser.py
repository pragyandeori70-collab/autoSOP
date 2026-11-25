"""
Python NLP & Rule-Based SOP Parser Service
Ported from js/parser.js (FR-04, FR-05, FR-06)
"""
import re

class SOPParser:
    def __init__(self):
        self.known_roles = [
            "User", "Student", "Applicant", "Customer", "Client", "Member",
            "Developer", "Author", "Instructor", "Candidate", "Participant",
            "System", "You", "Creator", "Operator",
            "Procurement Officer", "Finance Manager", "Department Head",
            "Department Manager", "IT Administrator", "IT Manager",
            "Dean of Administration", "IT Coordinator", "System Administrator",
            "IT Director", "IT Support Team", "HR", "Employee",
            "Supervisor", "Academic Dean", "QA Engineer", "Release Manager",
            "Security Officer", "Auditor", "Requester", "Clerk", "Manager",
            "Vendor", "Admin", "HOD", "IT"
        ]

        self.vague_keywords = [
            "soon", "as needed", "appropriate", "timely", "timely manner",
            "promptly", "as applicable", "reasonable time", "roughly", "whenever possible"
        ]

        self.action_verbs = [
            "prepares", "submits", "verifies", "approves", "authorizes",
            "rejects", "places", "dispatches", "creates", "configures",
            "delivers", "reviews", "returns", "checks", "notifies", "initiates",
            "executes", "generates", "validates", "updates", "confirms", "closes",
            "sends", "orders", "issues", "receives", "forwards", "assigns",
            "records", "handles", "opens", "clicks", "fills", "selects", "logs",
            "downloads", "uploads", "enters", "follows", "reads", "completes"
        ]

    def _discover_roles(self, raw_text: str) -> list[str]:
        """Extract any roles declared in Roles/Responsibilities sections."""
        roles = list(self.known_roles)
        roles_match = re.search(
            r'(?:Roles|Responsibilities)[:\s]*\n(.*?)(?:\n\s*\d+[\.\)]|\n\s*(?:Procedure|Steps|Workflow)|\Z)',
            raw_text,
            re.IGNORECASE | re.DOTALL
        )
        if roles_match:
            for m in re.finditer(r'([A-Za-z][A-Za-z\s]+?):', roles_match.group(1)):
                r = ' '.join(m.group(1).split()).strip()
                if len(r) >= 2 and r not in roles:
                    roles.append(r)
        return roles

    def segment_sentences(self, raw_text: str):
        """
        Intelligently parses plain text or extracted PDF/DOCX documents into
        procedural sentences, stripping headers, footers, and table artifacts.
        """
        normalized = raw_text.replace("\r\n", "\n").replace("\r", "\n")

        # Step 1: Detect if document has a dedicated Procedure section
        proc_match = re.search(
            r'(?:(?:\n|^)\s*(?:\d+[\.\)]\s*)?(?:Procedure|Process Steps|Workflow|Execution|Steps)\s*\n)(.*)',
            normalized,
            re.IGNORECASE | re.DOTALL
        )
        if proc_match:
            target_text = proc_match.group(1)
            end_match = re.search(
                r'\n(?:\d+[\.\)]\s*(?:Important Rules|Rules|Notes|Policy|Compliance|References|Approvals?|Exceptions|Quality Checks|Revision History)|End of SOP)',
                target_text,
                re.IGNORECASE
            )
            if end_match:
                target_text = target_text[:end_match.start()]
        else:
            target_text = normalized

        # Step 2: Clean lines and filter document noise
        table_headers = {'step', 'action', 'task', 'description', 'sr no', 's.no', 'details', 'no.', 'no', 'remarks'}
        metadata_keywords = {
            'standard operating procedure', 'sop', 'document id', 'doc id', 'version',
            'owner', 'department', 'purpose', 'scope', 'roles', 'responsibilities',
            'procedure', 'important rules'
        }

        lines = target_text.splitlines()
        cleaned_blocks = []
        curr_buffer = ''

        for line in lines:
            l = line.strip()
            if not l:
                continue

            lower_l = l.lower()
            # Skip page markers
            if re.match(r'^page\s+\d+(\s+(?:of|/)\s+\d+)?$', lower_l):
                continue
            # Skip table headers
            if lower_l in table_headers:
                continue
            # Skip metadata key-value headers if isolated
            if lower_l in metadata_keywords or re.match(r'^(?:document id|version|owner|department)\s*:', lower_l):
                continue

            # Isolated number indicates a step number in tabular layout
            if re.match(r'^\d+$', l):
                if curr_buffer:
                    cleaned_blocks.append(curr_buffer.strip())
                    curr_buffer = ''
                continue

            # Explicit step indicator (e.g. 'Step 1:', '1.', '•')
            if re.match(r'^(?:step\s*\d+[:\.]?|\d+[\.\)]|\u2022|\-|\*)\s*', l, re.IGNORECASE):
                if curr_buffer:
                    cleaned_blocks.append(curr_buffer.strip())
                    curr_buffer = ''
                curr_buffer = re.sub(r'^(?:step\s*\d+[:\.]?|\d+[\.\)]|\u2022|\-|\*)\s*', '', l, flags=re.IGNORECASE)
            else:
                if curr_buffer:
                    curr_buffer += ' ' + l
                else:
                    curr_buffer = l

        if curr_buffer:
            cleaned_blocks.append(curr_buffer.strip())

        # Step 3: Segment into sentences
        sentences = []
        seq = 1
        current_offset = 0

        for block in cleaned_blocks:
            parts = re.split(r'(?<=\.)\s+(?=[A-Z])', block)
            for part in parts:
                text = part.strip()
                if len(text) < 8 or len(text.split()) < 2:
                    continue

                start = raw_text.find(text, current_offset)
                if start == -1:
                    start = current_offset
                end = start + len(text)
                current_offset = end

                sentences.append({
                    "id": f"s_{seq}",
                    "seq": seq,
                    "text": text,
                    "start": start,
                    "end": end
                })
                seq += 1

        # Fallback if over-filtered
        if not sentences:
            fallback_lines = [l.strip() for l in raw_text.splitlines() if len(l.strip()) > 15]
            for l in fallback_lines:
                sentences.append({
                    "id": f"s_{seq}",
                    "seq": seq,
                    "text": l,
                    "start": 0,
                    "end": len(l)
                })
                seq += 1

        return sentences

    def extract_information(self, sentences, raw_text: str = ""):
        extracted_items = []
        ambiguities = []
        doc_roles = self._discover_roles(raw_text) if raw_text else list(self.known_roles)

        action_verb_pattern = (
            r'^(?:the\s+)?([A-Z][a-zA-Z]*(?:\s+[A-Z][a-zA-Z]+)?)\s+'
            r'(?:prepares|submits|checks|reviews|approves|places|issues|confirms|closes|sends|assigns|records|creates|verifies|updates|handles|notifies|executes|delivers|returns)'
        )

        for s in sentences:
            text = s["text"]
            lower = text.lower()

            # 1. Detect Vague Words & Ambiguities (FR-11, Rule V-10)
            matched_vague = [v for v in self.vague_keywords if v in lower]
            if matched_vague:
                ambiguities.append({
                    "sentence_id": s["id"],
                    "seq": s["seq"],
                    "text": text,
                    "reason": f"Contains vague phrasing ('{', '.join(matched_vague)}'). Lacks measurable bounds or concrete deadlines.",
                    "rule_code": "V-10",
                    "level": "Warning",
                    "confidence": 0.55
                })

            # 2. Extract Responsible Role (FR-05.2)
            detected_role = None

            # Sort by length descending so specific titles match first
            sorted_roles = sorted(doc_roles, key=lambda r: len(r), reverse=True)
            for role in sorted_roles:
                if len(role) <= 2:
                    # Case-sensitive match for short acronyms like HR, IT
                    if re.search(rf"\b{re.escape(role)}\b", text):
                        detected_role = "IT Administrator" if role == "IT" else role
                        break
                else:
                    if re.search(rf"\b{re.escape(role)}\b", text, re.IGNORECASE):
                        detected_role = role
                        break

            if not detected_role:
                # Catch phrases like "send it to the Department Head" or "by the Requester"
                target_role_match = re.search(
                    r"(?:to|by|with|assigned to)\s+the\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)",
                    text
                )
                if target_role_match and target_role_match.group(1) not in ["Vendor", "Reason", "Next"]:
                    candidate = target_role_match.group(1).strip()
                    if any(candidate.lower() in r.lower() for r in doc_roles):
                        detected_role = candidate

            if not detected_role:
                role_match = re.match(action_verb_pattern, text)
                if role_match and role_match.group(1) not in ["After", "If", "Once", "When", "Then", "An", "Incomplete"]:
                    detected_role = role_match.group(1).strip()
                    if detected_role == "IT":
                        detected_role = "IT Administrator"

            if not detected_role:
                # Imperative instructions in general user procedures default to "User"
                if re.match(r"^(?:please\s+)?(open|click|fill|submit|download|upload|enter|review|check|read|complete|prepare|write|create|choose|navigate|install|start|go|select|log\s+in|sign\s+in|provide|ensure|verify)\b", text, re.IGNORECASE):
                    detected_role = "User"
                elif re.search(r"\b(you|your|user|student|applicant|customer)\b", text, re.IGNORECASE):
                    detected_role = "User"

            # 3. Extract Conditions & Decisions (FR-06)
            is_conditional = bool(re.search(r"\b(if|whether|in case|when|unless|otherwise)\b", text, re.IGNORECASE))
            is_approval = bool(re.search(r"\b(approv|authoriz|reject|clearance|sign-off)\b", text, re.IGNORECASE))

            if is_conditional:
                condition_expr = text
                if_match = re.search(r"if\s+(.*?)(?:,|\s+then|\s+the)", text, re.IGNORECASE)
                if if_match and if_match.group(1):
                    condition_expr = if_match.group(1).strip()

                threshold_match = re.search(
                    r"(above|exceeds|greater than|more than|at least|below|less than|or less)\s+(?:Rs\.?|INR|\$)?\s*([\d,]+)",
                    text,
                    re.IGNORECASE
                )
                structured_cond = condition_expr
                if threshold_match:
                    op = ">" if re.search(r"above|exceeds|greater|more", threshold_match.group(1), re.IGNORECASE) else "<="
                    val = threshold_match.group(2).replace(",", "")
                    structured_cond = f"amount {op} {val}"

                extracted_items.append({
                    "id": f"item_cond_{s['seq']}",
                    "type": "condition",
                    "text": condition_expr,
                    "role": detected_role,
                    "condition": structured_cond,
                    "sentence_id": s["id"],
                    "confidence": 0.92,
                    "has_otherwise": bool(re.search(r"\botherwise\b", text, re.IGNORECASE))
                })
            else:
                extracted_items.append({
                    "id": f"item_act_{s['seq']}",
                    "type": "approval" if is_approval else "activity",
                    "text": text,
                    "role": detected_role,
                    "condition": None,
                    "sentence_id": s["id"],
                    "confidence": 0.95 if detected_role else 0.82
                })

                if not detected_role and not matched_vague:
                    ambiguities.append({
                        "sentence_id": s["id"],
                        "seq": s["seq"],
                        "text": text,
                        "reason": "Activity statement does not specify an identifiable responsible role or actor.",
                        "rule_code": "V-08",
                        "level": "Warning",
                        "confidence": 0.80
                    })

        return {
            "sentences": sentences,
            "extracted_items": extracted_items,
            "ambiguities": ambiguities
        }
