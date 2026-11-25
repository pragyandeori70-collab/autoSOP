"""
Export a flowchart as SVG or as a Word report.
"""
import io
from datetime import datetime
from xml.sax.saxutils import escape

# Box sizes - the editor draws its boxes at these same sizes.
SIZES = {"start": (130, 44), "end": (130, 44), "activity": (210, 64), "decision": (230, 96)}
INK = "#2b2a28"
PAPER = "#fbf9f5"
ACCENT = "#1f5f5b"


def _wrap(text, width=26, max_lines=3):
    words, lines, line = (text or "").split(), [], ""
    for word in words:
        if len(line) + len(word) + 1 > width and line:
            lines.append(line)
            line = word
        else:
            line = f"{line} {word}".strip()
    if line:
        lines.append(line)
    if len(lines) > max_lines:
        lines = lines[:max_lines]
        lines[-1] = lines[-1][: width - 1] + "…"
    return lines or [""]


def to_svg(title, nodes, edges):
    if not nodes:
        return '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"></svg>'

    box = {}
    for n in nodes:
        w, h = SIZES.get(n["type"], SIZES["activity"])
        x, y = n["position"]["x"], n["position"]["y"]
        box[n["id"]] = (x, y, w, h)

    pad = 50
    min_x = min(b[0] for b in box.values()) - pad
    min_y = min(b[1] for b in box.values()) - pad - 30
    max_x = max(b[0] + b[2] for b in box.values()) + pad
    max_y = max(b[1] + b[3] for b in box.values()) + pad
    width, height = max_x - min_x, max_y - min_y

    out = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width:.0f}" height="{height:.0f}" '
        f'viewBox="{min_x:.0f} {min_y:.0f} {width:.0f} {height:.0f}" font-family="Segoe UI, Arial, sans-serif">',
        "<defs>"
        f'<marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">'
        f'<path d="M0,0 L10,5 L0,10 z" fill="{INK}"/></marker></defs>',
        f'<rect x="{min_x:.0f}" y="{min_y:.0f}" width="{width:.0f}" height="{height:.0f}" fill="{PAPER}"/>',
        f'<text x="{min_x + 20:.0f}" y="{min_y + 28:.0f}" font-size="16" font-weight="600" fill="{INK}">{escape(title or "Flowchart")}</text>',
    ]

    for e in edges:
        if e["source"] not in box or e["target"] not in box:
            continue
        sx, sy, sw, sh = box[e["source"]]
        tx, ty, tw, th = box[e["target"]]
        x1, y1 = sx + sw / 2, sy + sh
        x2, y2 = tx + tw / 2, ty
        lift = max(40, abs(y2 - y1) / 2)
        out.append(
            f'<path d="M{x1:.0f},{y1:.0f} C{x1:.0f},{y1 + lift:.0f} {x2:.0f},{y2 - lift:.0f} {x2:.0f},{y2:.0f}" '
            f'fill="none" stroke="{INK}" stroke-width="1.5" marker-end="url(#arrow)"/>'
        )
        if e.get("label"):
            mx, my = (x1 + x2) / 2, (y1 + y2) / 2
            out.append(
                f'<rect x="{mx - 4 - len(e["label"]) * 3.2:.0f}" y="{my - 10:.0f}" '
                f'width="{len(e["label"]) * 6.4 + 8:.0f}" height="18" fill="{PAPER}"/>'
                f'<text x="{mx:.0f}" y="{my + 3:.0f}" font-size="11" text-anchor="middle" fill="{INK}">{escape(e["label"])}</text>'
            )

    for n in nodes:
        x, y, w, h = box[n["id"]]
        cx, cy = x + w / 2, y + h / 2
        kind = n["type"]
        if kind in ("start", "end"):
            fill = ACCENT if kind == "start" else INK
            out.append(f'<rect x="{x:.0f}" y="{y:.0f}" width="{w}" height="{h}" rx="{h / 2:.0f}" fill="{fill}"/>')
            colour = "#ffffff"
        elif kind == "decision":
            pts = f"{cx:.0f},{y:.0f} {x + w:.0f},{cy:.0f} {cx:.0f},{y + h:.0f} {x:.0f},{cy:.0f}"
            out.append(f'<polygon points="{pts}" fill="#f3e6c8" stroke="{INK}" stroke-width="1.5"/>')
            colour = INK
        else:
            out.append(f'<rect x="{x:.0f}" y="{y:.0f}" width="{w}" height="{h}" rx="4" fill="#ffffff" stroke="{INK}" stroke-width="1.5"/>')
            colour = INK

        lines = _wrap(n["label"], 22 if kind == "decision" else 26)
        top = cy - (len(lines) - 1) * 7 - (6 if (n.get("role") and kind == "activity") else 0)
        for i, line in enumerate(lines):
            out.append(f'<text x="{cx:.0f}" y="{top + i * 14 + 4:.0f}" font-size="12" text-anchor="middle" fill="{colour}">{escape(line)}</text>')
        if n.get("role") and kind == "activity":
            out.append(f'<text x="{cx:.0f}" y="{y + h - 7:.0f}" font-size="10" text-anchor="middle" fill="{ACCENT}">{escape(n["role"])}</text>')

    out.append("</svg>")
    return "\n".join(out)


def to_docx(data):
    """
    data: title, project, version, nodes, edges, issues (with decision),
          scenarios, history
    """
    from docx import Document
    from docx.shared import Pt

    doc = Document()
    doc.styles["Normal"].font.name = "Calibri"
    doc.styles["Normal"].font.size = Pt(10.5)

    doc.add_heading(data["title"], level=0)
    doc.add_paragraph(
        f'Project: {data.get("project") or "-"}   |   Version {data["version"]}   |   '
        f'Exported {datetime.now().strftime("%d %b %Y, %H:%M")}'
    )

    labels = {n["id"]: n["label"] for n in data["nodes"]}

    doc.add_heading("Steps", level=1)
    table = doc.add_table(rows=1, cols=5)
    table.style = "Light Grid Accent 1"
    for cell, text in zip(table.rows[0].cells, ["#", "Box", "Who", "Condition", "From the SOP"]):
        cell.text = text
    for i, n in enumerate(data["nodes"], 1):
        row = table.add_row().cells
        row[0].text = str(i)
        row[1].text = f'{n["label"]} ({n["type"]})'
        row[2].text = n.get("role") or ""
        row[3].text = n.get("condition") or ""
        row[4].text = n.get("source_sentence") or ""

    doc.add_heading("Arrows", level=1)
    for e in data["edges"]:
        label = f' [{e["label"]}]' if e.get("label") else ""
        doc.add_paragraph(f'{labels.get(e["source"], "?")}  →  {labels.get(e["target"], "?")}{label}', style="List Bullet")

    doc.add_heading("Checks", level=1)
    if not data["issues"]:
        doc.add_paragraph("No problems found.")
    for issue in data["issues"]:
        decision = issue.get("decision")
        tail = f' - {decision}' if decision else ""
        doc.add_paragraph(f'{issue["level"]} {issue["rule_code"]}: {issue["message"]}{tail}', style="List Bullet")

    doc.add_heading("Test scenarios", level=1)
    if not data["scenarios"]:
        doc.add_paragraph("No scenarios were run.")
    for sc in data["scenarios"]:
        verdict = "Passed" if sc["outcome"] == "pass" else "Failed"
        doc.add_paragraph(f'{verdict}: {sc["name"]} - {sc["message"]}', style="List Bullet")

    doc.add_heading("Version history", level=1)
    for h in data["history"]:
        when = h["created_at"][:16].replace("T", " ") if h.get("created_at") else ""
        doc.add_paragraph(f'Version {h["version"]} ({when}): {h["summary"]}', style="List Bullet")

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()
