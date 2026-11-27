"""
Python NLP & Rule-Based SOP Parser Service
Ported from js/parser.js (FR-04, FR-05, FR-06)
"""
import re


class SOPParser:
    def __init__(self):
        self.known_roles = [
            "Procurement Officer", "Procurement Manager", "Procurement Section",
            "Procurement", "Finance Manager", "Finance Team", "Finance",
            "Department Head", "Department Manager", "IT Administrator",
            "IT Manager", "Dean of Administration", "IT Coordinator",
            "System Administrator", "IT Director", "IT Support Team",
            "Academic Dean", "QA Engineer", "Release Manager",
            "Security Officer", "Authorised Approver", "Authorized Approver",
            "Approver", "Supervisor", "Auditor", "Requester", "Librarian",
            "Clerk", "Manager", "Vendor", "Admin", "HOD", "HR", "IT",
            "Employee", "Student", "Applicant", "Customer", "Client",
            "Member", "Developer", "Author", "Instructor", "Candidate",
            "Participant", "System", "You", "Creator", "Operator", "User"
        ]

        self.vague_keywords = [
            "soon", "as needed", "appropriate", "timely", "timely manner",
            "promptly", "as applicable", "reasonable time", "roughly", "whenever possible"
        ]

        self.action_verbs = [
            "prepares", "submits", "verifies", "approves", "authorizes", "authorised",
            "rejects", "places", "dispatches", "creates", "configures", "obtains",
            "delivers", "reviews", "returns", "checks", "notifies", "initiates",
            "executes", "generates", "validates", "updates", "confirms", "closes",
            "sends", "orders", "issues", "receives", "forwards", "assigns",
            "records", "handles", "opens", "clicks", "fills", "selects", "logs",
            "downloads", "uploads", "enters", "follows", "reads", "completes",
            "raises", "routes", "matches", "files", "informs", "requests", "saves"
        ]

    def _discover_roles(self, raw_text: str) -> list[str]:
        """Extract any roles declared in Roles/Responsibilities sections."""
        roles = list(self.known_roles)
        roles_match = re.search(
            r'(?:Roles(?:\s+and\s+responsibilities)?|Responsibilities)[:\s]*\n(.*?)(?:\n\s*\d+[\.\)]|\n\s*(?:Procedure|Process Steps|Steps|Workflow)|\Z)',
            raw_text,
            re.IGNORECASE | re.DOTALL
        )
        if roles_match:
            section = roles_match.group(1)
            # Match "Role: description"
            for m in re.finditer(r'([A-Za-z][A-Za-z\s]{1,35}?):', section):
                r = ' '.join(m.group(1).split()).strip()
                if len(r) >= 2 and r not in roles:
                    roles.append(r)
            # Match prose responsibilities like "The Requester raises... The authorised Approver approves... Procurement places..."
            for m in re.finditer(
                r'(?:^|\.\s+)(?:The\s+)?(?:authorised\s+|authorized\s+)?([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\s+(?:raises|checks|approves|places|submits|reviews|verifies|creates|assigns|handles|identifies|maintains)',
                section
            ):
                r = ' '.join(m.group(1).split()).strip()
                if len(r) >= 2 and r not in roles:
                    roles.append(r)
        return roles

    def _detect_role_in_text(self, text: str, doc_roles: list[str]) -> str | None:
        """Identify the primary actor/role in a sentence or clause."""
        if not text:
            return None

        sorted_roles = sorted(doc_roles, key=lambda r: len(r), reverse=True)

        # 1. Priority: Subject role at the start of the clause ("HR submits...", "The Approver records...", "After approval, Procurement obtains...")
        cleaned_lead = re.sub(
            r'^(?:After\s+[\w\s]+?,\s*|Once\s+[\w\s]+?,\s*|When\s+[\w\s]+?,\s*|If\s+.+?,\s+(?=[A-Za-z])|Otherwise,?\s*|Then,?\s*)',
            '',
            text.strip(),
            flags=re.IGNORECASE
        )

        for candidate_str in (cleaned_lead, text.strip()):
            for role in sorted_roles:
                if len(role) <= 2:
                    if re.match(rf'^(?:the\s+)?{re.escape(role)}\b', candidate_str):
                        return "IT Administrator" if role == "IT" else role
                else:
                    if re.match(rf'^(?:the\s+)?(?:authorised\s+|authorized\s+|assigned\s+|department\s+)?{re.escape(role)}\b', candidate_str, re.IGNORECASE):
                        return role

        # 2. Target role in routing / assignment ("send it to the Finance Manager", "Route the request to the authorised Approver", "returned to the requester")
        target_match = re.search(
            r'\b(?:route(?:d)?\s+(?:the\s+\w+\s+)?to|send\s+(?:it\s+)?to|goes\s+to|assigned\s+to|by)\s+(?:the\s+)?(?:authorised\s+|authorized\s+)?([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)',
            text,
            re.IGNORECASE
        )
        if target_match:
            cand = target_match.group(1).strip()
            for role in sorted_roles:
                if role.lower() == cand.lower():
                    return "IT Administrator" if role == "IT" else role

        # 3. Any explicit known role mentioned in the clause (excluding passive targets like "notify the customer", "inform the student", "return to the requester")
        stripped_recipients = re.sub(
            r'\b(?:notify|inform|alert|email|contact|message|return(?:ed)?\s+(?:[\w\s]+?\s+)?to|send\s+(?:[\w\s]+?\s+)?to|forward\s+to|report\s+to)\s+(?:the\s+)?[A-Za-z]+(?:\s+[A-Za-z]+)?',
            '',
            text,
            flags=re.IGNORECASE
        )
        for role in sorted_roles:
            if len(role) <= 2:
                if re.search(rf'\b{re.escape(role)}\b', stripped_recipients):
                    return "IT Administrator" if role == "IT" else role
            else:
                # Avoid matching possessive like "employee's" as the actor if another role exists
                if re.search(rf'\b{re.escape(role)}\b(?!\'s|\u2019s)', stripped_recipients, re.IGNORECASE):
                    return role

        # 4. Subject before action verb fallback
        action_verb_pattern = (
            r'^(?:the\s+)?([A-Z][a-zA-Z]*(?:\s+[A-Z][a-zA-Z]+)?)\s+'
            r'(?:prepares|submits|checks|reviews|approves|places|issues|confirms|closes|sends|assigns|records|creates|verifies|updates|handles|notifies|executes|delivers|returns|obtains|routes|files|matches)'
        )
        role_match = re.match(action_verb_pattern, cleaned_lead)
        if role_match and role_match.group(1) not in [
            "After", "If", "Once", "When", "Then", "An", "Incomplete", "Rejected", "Record", "File", "Route"
        ]:
            detected = role_match.group(1).strip()
            return "IT Administrator" if detected == "IT" else detected

        # 5. Imperative procurement / operational steps
        if re.match(r'^(?:record\s+delivery|file\s+the\s+request|obtain\s+quotations|issue\s+the\s+purchase\s+order)\b', text.strip(), re.IGNORECASE):
            if any(r.lower() == "procurement" for r in doc_roles):
                return "Procurement"
            if any("procurement" in r.lower() for r in doc_roles):
                return next(r for r in doc_roles if "procurement" in r.lower())

        return None

    def segment_sentences(self, raw_text: str):
        """
        Intelligently parses plain text or extracted PDF/DOCX documents into
        procedural steps/sentences, stripping headers, footers, and non-procedure sections.
        """
        normalized = raw_text.replace("\r\n", "\n").replace("\r", "\n")
        # Normalize special currency/bullet glyphs from PDF extraction
        normalized = normalized.replace("\u25a0", "Rs. ").replace("\x7f", "• ")

        # Step 1: Isolate the dedicated Procedure section if present
        proc_match = re.search(
            r'(?:(?:\n|^)\s*(?:\d+[\.\)]\s*)?(?:Procedure|Process Steps|Workflow|Execution|Steps)\s*\n)(.*)',
            normalized,
            re.IGNORECASE | re.DOTALL
        )
        if proc_match:
            target_text = proc_match.group(1)
            end_match = re.search(
                r'\n\s*(?:\d+[\.\)]\s*(?:Important Rules|Rules|Notes|Policy|Compliance|References|Approvals?|Exceptions(?:\s*/\s*Quality Checks)?|Quality Checks|Revision History|Records(?:\s+to\s+retain)?|Review|Service targets|Urgent purchase exception|Control rules)|Note\s*:|End of (?:SOP|PROCEDURE))',
                target_text,
                re.IGNORECASE
            )
            if end_match:
                target_text = target_text[:end_match.start()]
        else:
            target_text = normalized

        # Step 2: Clean lines and group into procedural steps
        table_headers = {
            'step', 'action', 'task', 'description', 'sr no', 's.no',
            'details', 'no.', 'no', 'remarks', 'step action'
        }
        metadata_keywords = {
            'standard operating procedure', 'sop', 'document id', 'doc id', 'version',
            'owner', 'department', 'purpose', 'scope', 'roles', 'responsibilities',
            'procedure', 'important rules', 'records', 'review'
        }

        lines = target_text.splitlines()
        cleaned_blocks = []
        curr_buffer = ''

        for line in lines:
            l = line.strip()
            if not l:
                continue

            lower_l = l.lower()
            # Skip page markers and running headers
            if re.match(r'^page\s+\d+(\s+(?:of|/)\s+\d+)?$', lower_l):
                continue
            if re.match(r'^[A-Z]{2,6}-(?:SOP-)?\d+\s*\|', l):
                continue
            if lower_l in table_headers:
                continue
            if lower_l in metadata_keywords or re.match(r'^(?:document id|document type|version|owner|department|note)\s*:', lower_l):
                continue

            # Isolated step number in tabular PDF layout (e.g., "1" on its own line)
            if re.match(r'^\d{1,2}$', l):
                if curr_buffer:
                    cleaned_blocks.append(curr_buffer.strip())
                    curr_buffer = ''
                continue

            # Step heading like "Step 1 — Submit request"
            step_heading_match = re.match(r'^step\s*\d+\s*[\u2014\u2013\-:]\s*(.+)$', l, re.IGNORECASE)
            if step_heading_match:
                if curr_buffer:
                    cleaned_blocks.append(curr_buffer.strip())
                    curr_buffer = ''
                continue

            # Inline numbered step like "1. The Requester...", "1) The...", or "1 The Requester..."
            inline_step_match = re.match(
                r'^(?:step\s*\d+[:\.]?|\d{1,2}[\.\)]|\d{1,2}(?=\s+(?:The|A|An|If|After|Once|When|Otherwise|Route|Record|File|Check|Verify|Submit|Employee|Student|Admin|HR|IT|Librarian|Procurement|Department|Finance|Requester|Approver|Manager)\b)|\u2022|\-|\*)\s*(.+)$',
                l,
                re.IGNORECASE
            )
            if inline_step_match:
                if curr_buffer:
                    cleaned_blocks.append(curr_buffer.strip())
                    curr_buffer = ''
                curr_buffer = inline_step_match.group(1).strip()
            else:
                if curr_buffer:
                    curr_buffer += ' ' + l
                else:
                    curr_buffer = l

        if curr_buffer:
            cleaned_blocks.append(curr_buffer.strip())

        # Step 3: Segment blocks into procedural sentences
        sentences = []
        seq = 1
        current_offset = 0

        for block in cleaned_blocks:
            # Also split if a single block has inline numbered steps like "1 The Requester... 2 The Department Manager..."
            sub_blocks = re.split(
                r'(?<=\.)\s+(?=\d{1,2}\s+(?:The|A|An|If|After|Once|When|Otherwise|Route|Record|File)\b)',
                block
            )
            for sb in sub_blocks:
                sb_clean = re.sub(r'^\d{1,2}[\.\)]?\s+', '', sb.strip())
                # Keep tightly coupled paired conditional sentences together if they are short If-Approved / If-Rejected pairs,
                # or split normally by sentence boundary
                parts = re.split(r'(?<=\.)\s+(?=[A-Z])', sb_clean)
                for part in parts:
                    text = part.strip()
                    if len(text) < 6 or len(text.split()) < 2:
                        continue

                    start = raw_text.find(text[:25], current_offset)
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

    @staticmethod
    def _clean_action_label(text: str, max_len: int = 44) -> str:
        """Turn a raw clause into a clean, readable step label."""
        if not text:
            return "Proceed to next step"
        s = text.strip().rstrip(".")
        # Remove leading transitional connectors
        s = re.sub(r'^(?:then|otherwise|after\s+approval|once\s+approved|once\s+authorized|if\s+approved|if\s+rejected)\s*,?\s*', '', s, flags=re.IGNORECASE).strip()
        if not s:
            s = text.strip().rstrip(".")
        s = s[0].upper() + s[1:] if s else s
        if len(s) > max_len:
            return s[:max_len - 2].rstrip() + "…"
        return s

    def extract_information(self, sentences, raw_text: str = ""):
        extracted_items = []
        ambiguities = []
        doc_roles = self._discover_roles(raw_text) if raw_text else list(self.known_roles)
        last_role = None

        i = 0
        while i < len(sentences):
            s = sentences[i]
            text = s["text"].strip()
            lower = text.lower()

            # Check for vague keywords (Rule V-10)
            matched_vague = [v for v in self.vague_keywords if re.search(rf'\b{re.escape(v)}\b', lower)]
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

            detected_role = self._detect_role_in_text(text, doc_roles)

            # Inherit role for continuation imperative steps ONLY when the previous sentence came from an explicit organizational role in a multi-step section (like Procurement in Steps 5-7)
            if not detected_role and last_role in ("Procurement", "Procurement Officer", "IT Administrator") and re.match(
                r'^(?:record\s+delivery|file\s+the\s+request|update\s+the\s+library|save\s+student)\b',
                text,
                re.IGNORECASE
            ):
                detected_role = last_role

            if not detected_role:
                if re.match(r'^(?:please\s+)?(open|click|fill|submit|download|upload|enter|choose|navigate|install|start|go|select|log\s+in|sign\s+in)\b', text, re.IGNORECASE):
                    detected_role = "User"
                elif re.search(r'\b(you|your|user)\b', text, re.IGNORECASE):
                    detected_role = "User"

            if detected_role:
                last_role = detected_role

            # ── CASE A: Paired consecutive "If <cond1>, <act1>." + "If <cond2> / Otherwise, <act2>." ──
            if i + 1 < len(sentences):
                next_s = sentences[i + 1]
                next_text = next_s["text"].strip()

                m1 = re.match(r'^If\s+(.+?),\s+([A-Za-z].+)$', text, re.IGNORECASE)
                m2_if = re.match(r'^If\s+(.+?),\s+([A-Za-z].+)$', next_text, re.IGNORECASE)
                m2_oth = re.match(r'^Otherwise,?\s*(.+)$', next_text, re.IGNORECASE)

                # Check if m1 and m2 form opposite branches of the same decision
                is_opposite_pair = False
                if m1 and m2_oth:
                    is_opposite_pair = True
                elif m1 and m2_if:
                    c1, c2 = m1.group(1).lower(), m2_if.group(1).lower()
                    opposite_pairs = [
                        ("approved", "rejected"), ("approves", "rejects"),
                        ("complete", "incomplete"), ("incomplete", "complete"),
                        ("valid", "invalid"), ("incomplete", "valid"),
                        ("available", "unavailable"), ("unavailable", "available"),
                        ("in stock", "out of stock"), ("correct", "damaged"),
                        ("50,000", "50,000"), ("1,00,000", "1,00,000"),
                        ("declines", "accepts"), ("accepts", "declines"),
                        ("succeeds", "fails"), ("fails", "succeeds"),
                        ("success", "fail"), ("fail", "success"),
                        ("passes", "fails"), ("true", "false"),
                    ]
                    if any((a in c1 and b in c2) or (b in c1 and a in c2) for a, b in opposite_pairs):
                        is_opposite_pair = True

                if is_opposite_pair:
                    cond1_raw = m1.group(1).strip()
                    act1_raw = m1.group(2).strip()
                    role1 = self._detect_role_in_text(act1_raw, doc_roles) or detected_role or last_role or "User"

                    if m2_oth:
                        cond2_raw = "Otherwise"
                        act2_raw = m2_oth.group(1).strip()
                    else:
                        cond2_raw = m2_if.group(1).strip()
                        act2_raw = m2_if.group(2).strip()
                    role2 = self._detect_role_in_text(act2_raw, doc_roles) or detected_role or last_role or "User"

                    neg_keywords = [
                        "unavailable", "incomplete", "missing", "invalid", "reject",
                        "fail", "out of stock", "damaged", "incorrect", "decline", "not "
                    ]
                    c1_is_neg = any(k in cond1_raw.lower() for k in neg_keywords)
                    c2_is_neg = any(k in cond2_raw.lower() for k in neg_keywords)

                    # Determine clean decision question & branch labels so Left = Positive/Continue and Right = Negative/Exception
                    thresh = re.search(r'(?:Rs\.?|INR|\$|\u20b9)?\s*([\d,]+)', cond1_raw + " " + cond2_raw)
                    if thresh and ("above" in (cond1_raw + cond2_raw).lower() or "less" in (cond1_raw + cond2_raw).lower() or "exceeds" in (cond1_raw + cond2_raw).lower()):
                        val = thresh.group(1)
                        val_clean = val.replace(",", "")
                        dec_label = f"Amount > Rs. {val}?"
                        structured_cond = f"amount > {val_clean}"
                        if any(w in cond1_raw.lower() for w in ["above", "exceeds", "greater", "more"]):
                            yes_act, yes_role, yes_edge = act1_raw, role1, f"Yes (> {val})"
                            no_act, no_role, no_edge = act2_raw, role2, f"No (<= {val})"
                        else:
                            yes_act, yes_role, yes_edge = act2_raw, role2, f"Yes (> {val})"
                            no_act, no_role, no_edge = act1_raw, role1, f"No (<= {val})"
                    elif any(w in (cond1_raw + " " + cond2_raw).lower() for w in ["approv", "reject"]):
                        dec_label = "Request Approved?"
                        structured_cond = "status == 'Approved'"
                        if not c1_is_neg:
                            yes_act, yes_role, yes_edge = act1_raw, role1, "Approved"
                            no_act, no_role, no_edge = act2_raw, role2, "Rejected"
                        else:
                            yes_act, yes_role, yes_edge = act2_raw, role2, "Approved"
                            no_act, no_role, no_edge = act1_raw, role1, "Rejected"
                    else:
                        # Put positive condition as the decision question and left ("Yes") branch
                        if c1_is_neg and not c2_is_neg and cond2_raw != "Otherwise":
                            pos_cond = cond2_raw
                            neg_cond = cond1_raw
                            yes_act, yes_role = act2_raw, role2
                            no_act, no_role = act1_raw, role1
                        else:
                            pos_cond = cond1_raw
                            neg_cond = cond2_raw
                            yes_act, yes_role = act1_raw, role1
                            no_act, no_role = act2_raw, role2

                        pos_clean = pos_cond.strip().rstrip("?")
                        pos_clean = pos_clean[0].upper() + pos_clean[1:] if pos_clean else "Condition Met"
                        dec_label = f"{pos_clean}?"
                        structured_cond = pos_cond

                        if "available" in pos_cond.lower():
                            yes_edge, no_edge = "Available", "Unavailable"
                        elif "succeed" in pos_cond.lower() or "fail" in neg_cond.lower():
                            yes_edge, no_edge = "Success", "Failed"
                        elif "valid" in pos_cond.lower():
                            yes_edge, no_edge = "Valid", "Incomplete / Invalid"
                        elif "in stock" in pos_cond.lower():
                            yes_edge, no_edge = "In Stock", "Out of Stock"
                        else:
                            yes_edge, no_edge = "Yes", "No (otherwise)"

                    no_terminates = bool(re.search(
                        r'\b(return(?:ed)?|reject(?:ed)?|cannot\s+proceed|inform|notify|close(?:d)?|cancel(?:led)?|stop)\b',
                        no_act,
                        re.IGNORECASE
                    ))

                    extracted_items.append({
                        "id": f"item_cond_{s['seq']}",
                        "type": "condition",
                        "text": dec_label,
                        "role": detected_role,
                        "condition": structured_cond,
                        "sentence_id": s["id"],
                        "confidence": 0.94,
                        "has_otherwise": True,
                        "yes_label": self._clean_action_label(yes_act),
                        "yes_role": yes_role,
                        "yes_edge": yes_edge,
                        "no_label": self._clean_action_label(no_act),
                        "no_role": no_role,
                        "no_edge": no_edge,
                        "no_terminates": no_terminates,
                    })
                    i += 2
                    continue

            # ── CASE B: Approval / Rejection Decision Sentence (e.g., "The Approver records an approval or rejection and provides a reason if rejected.") ──
            if re.search(r'\b(?:approval\s+or\s+rejection|approves?\s+or\s+rejects?)\b', text, re.IGNORECASE):
                role_appr = detected_role or "Approver"
                yes_label = "Record approval decision"
                yes_role = role_appr
                no_label = "Record rejection reason & return"
                no_role = role_appr

                extracted_items.append({
                    "id": f"item_cond_{s['seq']}",
                    "type": "condition",
                    "text": "Request Approved?",
                    "role": role_appr,
                    "condition": "status == 'Approved'",
                    "sentence_id": s["id"],
                    "confidence": 0.94,
                    "has_otherwise": True,
                    "yes_label": yes_label,
                    "yes_role": yes_role,
                    "yes_edge": "Approved",
                    "no_label": no_label,
                    "no_role": no_role,
                    "no_edge": "Rejected",
                    "no_terminates": True,
                })
                i += 1
                continue

            # ── CASE C: Routing by Approval Limit / Threshold (e.g., "Route the request to the authorised Approver according to the organisation's approval limit (for example, requests above ₹50,000 may require higher approval).") ──
            thresh_route_match = re.search(
                r'(?:approval\s+limit|requests?\s+(?:above|exceeding))\b.*?(?:above|exceeds|greater\s+than)\s*(?:Rs\.?|INR|\$|\u20b9)?\s*([\d,]+)',
                text,
                re.IGNORECASE
            )
            if thresh_route_match and not text.lower().startswith("if "):
                val = thresh_route_match.group(1)
                val_clean = val.replace(",", "")
                role_route = detected_role or "Approver"
                extracted_items.append({
                    "id": f"item_cond_{s['seq']}",
                    "type": "condition",
                    "text": f"Amount > Rs. {val}?",
                    "role": role_route,
                    "condition": f"amount > {val_clean}",
                    "sentence_id": s["id"],
                    "confidence": 0.93,
                    "has_otherwise": True,
                    "yes_label": "Route for higher approval",
                    "yes_role": "Higher Approver",
                    "yes_edge": f"Yes (> {val})",
                    "no_label": f"Route to {role_route}",
                    "no_role": role_route,
                    "no_edge": f"No (<= {val})",
                    "no_terminates": False,
                })
                i += 1
                continue

            # ── CASE D: Standard "If <cond>, <yes_action>; otherwise <no_action>" in a single sentence ──
            single_if_oth = re.match(
                r'^If\s+(.+?),\s+([A-Za-z].+?)(?:;\s*otherwise,?\s*|\.\s*Otherwise,?\s*|,?\s*otherwise\s+)(.+)$',
                text,
                re.IGNORECASE
            )
            if single_if_oth:
                cond_raw = single_if_oth.group(1).strip()
                yes_raw = single_if_oth.group(2).strip()
                no_raw = single_if_oth.group(3).strip()
                yes_role = self._detect_role_in_text(yes_raw, doc_roles) or detected_role or last_role or "User"
                no_role = self._detect_role_in_text(no_raw, doc_roles) or detected_role or last_role or "User"

                thresh_m = re.search(r'(above|exceeds|greater than|more than|below|less than)\s+(?:Rs\.?|INR|\$|\u20b9)?\s*([\d,]+)', cond_raw, re.IGNORECASE)
                if thresh_m:
                    val = thresh_m.group(2)
                    val_clean = val.replace(",", "")
                    op = ">" if re.search(r'above|exceeds|greater|more', thresh_m.group(1), re.IGNORECASE) else "<="
                    dec_label = f"Amount {op} Rs. {val}?"
                    structured_cond = f"amount {op} {val_clean}"
                    yes_edge = f"Yes ({op} {val})"
                    no_edge = "No (otherwise)"
                else:
                    dec_label = cond_raw.rstrip("?") + "?"
                    structured_cond = cond_raw
                    yes_edge = "Yes"
                    no_edge = "No (otherwise)"

                extracted_items.append({
                    "id": f"item_cond_{s['seq']}",
                    "type": "condition",
                    "text": dec_label,
                    "role": yes_role,
                    "condition": structured_cond,
                    "sentence_id": s["id"],
                    "confidence": 0.94,
                    "has_otherwise": True,
                    "yes_label": self._clean_action_label(yes_raw),
                    "yes_role": yes_role,
                    "yes_edge": yes_edge,
                    "no_label": self._clean_action_label(no_raw),
                    "no_role": no_role,
                    "no_edge": no_edge,
                    "no_terminates": False,
                })
                i += 1
                continue

            # ── CASE E: Single "If <cond>, <action>" sentence (without an 'otherwise' or paired second branch) ──
            single_if = re.match(r'^(?:If|When|In case)\s+(.+?),\s+([A-Za-z].+)$', text, re.IGNORECASE)
            if single_if:
                cond_raw = single_if.group(1).strip()
                act_raw = single_if.group(2).strip()
                act_role = self._detect_role_in_text(act_raw, doc_roles) or detected_role or last_role or ""

                thresh_m = re.search(r'(above|exceeds|greater than|more than|below|less than)\s+(?:Rs\.?|INR|\$|\u20b9)?\s*([\d,]+)', cond_raw, re.IGNORECASE)
                if thresh_m:
                    val = thresh_m.group(2)
                    val_clean = val.replace(",", "")
                    op = ">" if re.search(r'above|exceeds|greater|more', thresh_m.group(1), re.IGNORECASE) else "<="
                    dec_label = f"Amount {op} Rs. {val}?"
                    structured_cond = f"amount {op} {val_clean}"
                    yes_edge = f"Yes ({op} {val})"
                else:
                    cond_clean = cond_raw.rstrip("?")
                    cond_clean = cond_clean[0].upper() + cond_clean[1:] if cond_clean else "Condition Met"
                    dec_label = f"{cond_clean}?"
                    structured_cond = cond_raw
                    yes_edge = "Yes"

                extracted_items.append({
                    "id": f"item_cond_{s['seq']}",
                    "type": "condition",
                    "text": dec_label,
                    "role": act_role,
                    "condition": structured_cond,
                    "sentence_id": s["id"],
                    "confidence": 0.85,
                    "has_otherwise": False,
                    "single_branch": True,
                    "yes_label": self._clean_action_label(act_raw),
                    "yes_role": act_role,
                    "yes_edge": yes_edge,
                })
                i += 1
                continue

            # ── CASE E2: Implicit Approval Decision before "Rejected requests are returned..." + "After approval, ..." ──
            if re.match(r'^rejected\s+requests?\s+are\s+returned\b', text, re.IGNORECASE) and i + 1 < len(sentences) and re.match(r'^(?:after|once)\s+approv', sentences[i + 1]["text"].strip(), re.IGNORECASE):
                next_s = sentences[i + 1]
                next_text = next_s["text"].strip()
                yes_role = self._detect_role_in_text(next_text, doc_roles) or last_role or "User"
                no_role = self._detect_role_in_text(text, doc_roles) or last_role or "Requester"

                extracted_items.append({
                    "id": f"item_cond_{s['seq']}",
                    "type": "condition",
                    "text": "Request Approved?",
                    "role": yes_role,
                    "condition": "status == 'Approved'",
                    "sentence_id": s["id"],
                    "confidence": 0.94,
                    "has_otherwise": True,
                    "yes_label": self._clean_action_label(next_text),
                    "yes_role": yes_role,
                    "yes_edge": "Approved",
                    "no_label": self._clean_action_label(text),
                    "no_role": no_role,
                    "no_edge": "Rejected",
                    "no_terminates": True,
                })
                i += 2
                continue

            # ── CASE F: Normal Activity Step ──
            # Skip redundant "End the process." sentence since an End node is always synthesized
            if re.match(r'^end\s+(?:the\s+)?(?:process|procedure|workflow)\.?$', text, re.IGNORECASE):
                i += 1
                continue

            is_approval = bool(re.search(r'\b(approv|authoriz|reject|clearance|sign-off)\b', text, re.IGNORECASE))
            extracted_items.append({
                "id": f"item_act_{s['seq']}",
                "type": "approval" if is_approval else "activity",
                "text": self._clean_action_label(text, max_len=48),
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

            i += 1

        return {
            "sentences": sentences,
            "extracted_items": extracted_items,
            "ambiguities": ambiguities
        }
