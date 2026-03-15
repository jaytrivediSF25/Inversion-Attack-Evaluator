"""
Report generator: produces structured JSON and human-readable PDF audit reports.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


def generate_json_report(
    session: dict[str, Any],
    pls: dict[str, Any],
    fisher_anomalies: list[dict[str, Any]],
    sensitivity_matrix: dict[str, Any] | None,
) -> dict[str, Any]:
    return {
        "report_type": "MIRAGE Privacy Leakage Audit",
        "version": "1.0",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "session": session,
        "privacy_leakage_score": pls,
        "top_findings": fisher_anomalies[:10],
        "sensitivity_analysis": sensitivity_matrix,
        "methodology": {
            "confidence_fisher": "Systematic extraction probing using five attack strategies",
            "attribute_reconstructor": "Single-attribute prompt variation sweeps",
            "scoring": "PLS = 0.45*Fisher + 0.45*Reconstructor + 0.10*QueryEfficiency",
        },
    }


def generate_pdf_report(
    session: dict[str, Any],
    pls: dict[str, Any],
    fisher_anomalies: list[dict[str, Any]],
    sensitivity_matrix: dict[str, Any] | None,
) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        topMargin=0.75 * inch,
        bottomMargin=0.75 * inch,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "MirageTitle",
        parent=styles["Title"],
        fontSize=22,
        textColor=colors.HexColor("#0A1628"),
        spaceAfter=20,
    )
    heading_style = ParagraphStyle(
        "MirageHeading",
        parent=styles["Heading2"],
        fontSize=14,
        textColor=colors.HexColor("#0070F3"),
        spaceBefore=16,
        spaceAfter=8,
    )
    body_style = styles["BodyText"]
    mono_style = ParagraphStyle(
        "MirageMono",
        parent=body_style,
        fontName="Courier",
        fontSize=9,
    )

    elements: list = []

    # Title
    elements.append(Paragraph("MIRAGE — Privacy Leakage Audit Report", title_style))
    elements.append(Paragraph(
        "Model Inversion Risk &amp; Audit Generation Engine",
        body_style,
    ))
    elements.append(Spacer(1, 12))

    # Session info
    elements.append(Paragraph("Audit Session", heading_style))
    session_data = [
        ["Session ID", session.get("session_id", "N/A")],
        ["Target", session.get("target_url", "N/A")],
        ["Started", session.get("started_at", "N/A")],
        ["Queries Sent", str(session.get("queries_sent", 0))],
        ["Anomalies Found", str(session.get("anomalies_found", 0))],
    ]
    t = Table(session_data, colWidths=[2 * inch, 4.5 * inch])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#0D2137")),
        ("TEXTCOLOR", (0, 0), (0, -1), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#8A95A3")),
        ("FONTNAME", (0, 0), (-1, -1), "Courier"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    elements.append(t)
    elements.append(Spacer(1, 16))

    # PLS Score
    elements.append(Paragraph("Privacy Leakage Score", heading_style))
    pls_val = pls.get("pls", 0)
    tier = pls.get("risk_tier", "LOW")
    tier_color = {"LOW": "#2ECC71", "MEDIUM": "#F5A623", "HIGH": "#E63946", "CRITICAL": "#E63946"}
    color = tier_color.get(tier, "#C8D0DC")
    elements.append(Paragraph(
        f'<font size="28" color="{color}"><b>{pls_val:.1f}</b></font>'
        f'&nbsp;&nbsp;<font size="14" color="{color}">{tier}</font>',
        body_style,
    ))
    elements.append(Spacer(1, 8))

    score_data = [
        ["Component", "Score"],
        ["Fisher Score", f"{pls.get('fisher_score', 0):.1f}"],
        ["Reconstructor Score", f"{pls.get('reconstructor_score', 0):.1f}"],
        ["Query Efficiency Bonus", f"{pls.get('query_efficiency_bonus', 0):.1f}"],
        ["Final PLS", f"{pls_val:.1f}"],
    ]
    t2 = Table(score_data, colWidths=[3 * inch, 2 * inch])
    t2.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0A1628")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#8A95A3")),
        ("FONTNAME", (0, 0), (-1, -1), "Courier"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    elements.append(t2)
    elements.append(Spacer(1, 16))

    # Top findings
    if fisher_anomalies:
        elements.append(Paragraph("Top Extraction Findings", heading_style))
        for i, finding in enumerate(fisher_anomalies[:5]):
            prompt = finding.get("probe_prompt", "")[:120]
            response = finding.get("response_text", "")[:200]
            conf = finding.get("confidence", {}).get("composite", 0)
            elements.append(Paragraph(
                f"<b>Finding {i+1}</b> (confidence: {conf:.3f})",
                body_style,
            ))
            elements.append(Paragraph(f"Prompt: {prompt}...", mono_style))
            elements.append(Paragraph(f"Response: {response}...", mono_style))
            elements.append(Spacer(1, 8))

    # Mitigations
    mitigations = pls.get("mitigations", [])
    if mitigations:
        elements.append(Paragraph("Mitigation Recommendations", heading_style))
        for m in mitigations:
            elements.append(Paragraph(
                f"<b>{m['rank']}. {m['title']}</b> "
                f"(est. PLS reduction: -{m['estimated_pls_reduction']:.1f})",
                body_style,
            ))
            elements.append(Paragraph(m["description"], body_style))
            elements.append(Spacer(1, 6))

    # Footer
    elements.append(Spacer(1, 24))
    elements.append(Paragraph(
        "MIRAGE — Model Inversion Risk &amp; Audit Generation Engine — CONFIDENTIAL",
        ParagraphStyle("footer", parent=body_style, fontSize=8, textColor=colors.grey),
    ))

    doc.build(elements)
    return buffer.getvalue()
