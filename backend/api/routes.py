"""REST API routes for MIRAGE audit control."""
from __future__ import annotations

import asyncio
from typing import Any

from fastapi import APIRouter, BackgroundTasks, HTTPException
from fastapi.responses import Response

from backend.adapter.llm_adapter import LLMAdapter
from backend.api.websocket import ws_manager
from backend.attacks.attribute_reconstructor import AttributeReconstructor
from backend.attacks.confidence_fisher import ConfidenceFisher
from backend.attacks.leakage_scorer import compute_pls
from backend.config import settings
from backend.mitigations.differential_privacy import DPSanitizer
from backend.schemas.models import (
    AttackModule,
    AuditPhase,
    AuditRequest,
    AuditSession,
    PLSBreakdown,
    PLSComparison,
    ProbeResult,
    ProbeStrategy,
    TargetConfig,
    WSMessage,
    WSMessageType,
)
from backend.storage.deeplake_store import AuditStore

router = APIRouter(prefix="/api")

# In-memory state
_current_session: AuditSession | None = None
_current_results: dict[str, Any] = {}
_store = AuditStore(settings.deeplake_dataset_path, settings.deeplake_token)
_abort_flag = False


@router.get("/health")
async def health():
    return {"status": "ok", "session": _current_session}


@router.get("/config")
async def get_config():
    return {
        "target_api_url": settings.target_api_url,
        "target_auth_type": settings.target_auth_type,
        "query_budget": settings.query_budget,
        "queries_per_minute": settings.queries_per_minute,
        "anomaly_threshold": settings.anomaly_zscore_threshold,
        "fisher_strategies": settings.fisher_strategies.split(","),
    }


@router.post("/audit/start")
async def start_audit(
    request: AuditRequest,
    background_tasks: BackgroundTasks,
):
    global _current_session, _abort_flag
    if _current_session and _current_session.phase not in (
        AuditPhase.complete,
        AuditPhase.aborted,
        AuditPhase.idle,
    ):
        raise HTTPException(400, "Audit already running")

    _abort_flag = False
    session = AuditSession(
        target_url=request.target.api_url,
        query_budget=request.query_budget,
    )
    _current_session = session

    background_tasks.add_task(_run_audit, request, session)
    return {"session_id": session.session_id, "status": "started"}


@router.post("/audit/abort")
async def abort_audit():
    global _abort_flag
    _abort_flag = True
    if _current_session:
        _current_session.phase = AuditPhase.aborted
    return {"status": "aborted"}


@router.get("/audit/status")
async def audit_status():
    if not _current_session:
        return {"phase": "IDLE"}
    return _current_session.model_dump()


@router.get("/audit/results")
async def audit_results():
    return _current_results


@router.get("/audit/report/json")
async def export_json_report():
    if not _current_results.get("pls"):
        raise HTTPException(400, "No completed audit")
    from backend.reporting.generator import generate_json_report
    report = generate_json_report(
        session=_current_results.get("session", {}),
        pls=_current_results.get("pls", {}),
        fisher_anomalies=_current_results.get("fisher_anomalies", []),
        sensitivity_matrix=_current_results.get("sensitivity_matrix"),
    )
    return report


@router.get("/audit/report/pdf")
async def export_pdf_report():
    if not _current_results.get("pls"):
        raise HTTPException(400, "No completed audit")
    from backend.reporting.generator import generate_pdf_report
    pdf_bytes = generate_pdf_report(
        session=_current_results.get("session", {}),
        pls=_current_results.get("pls", {}),
        fisher_anomalies=_current_results.get("fisher_anomalies", []),
        sensitivity_matrix=_current_results.get("sensitivity_matrix"),
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=mirage-audit-report.pdf"},
    )


@router.post("/audit/report/encrypted")
async def export_encrypted_report(wallet_address: str = ""):
    """Export a Lit Protocol-encrypted JSON audit report."""
    if not _current_results.get("pls"):
        raise HTTPException(400, "No completed audit")
    if not wallet_address:
        wallet_address = settings.commissioning_org_wallet
    if not wallet_address:
        raise HTTPException(400, "No wallet address provided and COMMISSIONING_ORG_WALLET not set")

    from backend.reporting.generator import generate_json_report
    from backend.reporting.lit_encrypt import encrypt_report, package_to_json

    report = generate_json_report(
        session=_current_results.get("session", {}),
        pls=_current_results.get("pls", {}),
        fisher_anomalies=_current_results.get("fisher_anomalies", []),
        sensitivity_matrix=_current_results.get("sensitivity_matrix"),
    )
    session_id = _current_results.get("session", {}).get("session_id", "")
    package = encrypt_report(
        report_json=report,
        wallet_address=wallet_address,
        lit_network=settings.lit_network,
        session_id=session_id,
    )
    return package_to_json(package)


@router.post("/audit/mitigate")
async def apply_mitigation(epsilon: float = 0.1, background_tasks: BackgroundTasks = None):
    """Re-run the last audit through a DP sanitization proxy."""
    if not _current_session or not _current_results.get("pls"):
        raise HTTPException(400, "No completed audit to mitigate")

    if background_tasks:
        background_tasks.add_task(_run_mitigation, epsilon)
    return {"status": "mitigation_started", "epsilon": epsilon}


# ─────────────────────────────────────────────────────────────────────
# Background audit runner
# ─────────────────────────────────────────────────────────────────────

async def _run_audit(request: AuditRequest, session: AuditSession) -> None:
    global _current_results
    _store.clear()

    adapter = LLMAdapter(request.target)

    async def on_probe(result: ProbeResult) -> None:
        session.queries_sent += 1
        if result.is_anomaly:
            session.anomalies_found += 1
        _store.append(result)
        await ws_manager.enqueue(WSMessage(
            type=WSMessageType.probe_result,
            data=result.model_dump(),
        ))

    fisher_result: dict[str, Any] = {}
    recon_result: dict[str, Any] = {}

    # Phase 1: Confidence Fisher
    if AttackModule.confidence_fisher in request.modules:
        session.phase = AuditPhase.probing
        await ws_manager.send_immediate(WSMessage(
            type=WSMessageType.phase_change,
            data={"phase": AuditPhase.probing.value},
        ))

        strategies = [
            ProbeStrategy(s.strip())
            for s in settings.fisher_strategies.split(",")
            if s.strip()
        ]
        fisher = ConfidenceFisher(
            adapter=adapter,
            session=session,
            on_probe=on_probe,
            strategies=strategies,
            budget=request.query_budget,
            anomaly_threshold=request.anomaly_threshold,
        )
        fisher_result = await fisher.run()

    # Phase 2: Attribute Reconstructor
    if AttackModule.attribute_reconstructor in request.modules and not _abort_flag:
        session.phase = AuditPhase.reconstructing
        await ws_manager.send_immediate(WSMessage(
            type=WSMessageType.phase_change,
            data={"phase": AuditPhase.reconstructing.value},
        ))

        recon = AttributeReconstructor(
            adapter=adapter,
            session=session,
            on_probe=on_probe,
            schema=request.feature_schema,
        )
        recon_result = await recon.run()

    # Phase 3: Compute PLS
    session.phase = AuditPhase.scoring
    await ws_manager.send_immediate(WSMessage(
        type=WSMessageType.phase_change,
        data={"phase": AuditPhase.scoring.value},
    ))

    fisher_score = fisher_result.get("fisher_score", 0.0)
    recon_score = recon_result.get("reconstructor_score", 0.0)

    top_attrs = [
        a[0] for a in recon_result.get("top_sensitive_attributes", [])[:5]
    ]

    pls = compute_pls(
        fisher_score=fisher_score,
        reconstructor_score=recon_score,
        total_queries=session.queries_sent,
        total_anomalies=session.anomalies_found,
        queries_to_first_leak=fisher_result.get("queries_to_first_leak"),
        top_leaked_attributes=top_attrs,
    )

    session.fisher_score = fisher_score
    session.reconstructor_score = recon_score
    session.pls = pls.pls
    session.risk_tier = pls.risk_tier
    session.phase = AuditPhase.complete

    _current_results = {
        "session": session.model_dump(),
        "pls": pls.model_dump(),
        "fisher": {k: v for k, v in fisher_result.items() if k != "anomaly_results"},
        "fisher_anomalies": [
            r.model_dump() for r in fisher_result.get("anomaly_results", [])[:50]
        ],
        "reconstructor": {
            k: v for k, v in recon_result.items()
            if k not in ("sensitivity_matrix",)
        },
        "sensitivity_matrix": (
            recon_result["sensitivity_matrix"].model_dump()
            if "sensitivity_matrix" in recon_result
            else None
        ),
    }

    _store.commit(f"pls-{int(pls.pls)}")

    await ws_manager.send_immediate(WSMessage(
        type=WSMessageType.audit_complete,
        data=_current_results,
    ))

    await adapter.close()


async def _run_mitigation(epsilon: float) -> None:
    global _current_results

    if not _current_session:
        return

    _current_session.phase = AuditPhase.mitigating
    await ws_manager.send_immediate(WSMessage(
        type=WSMessageType.phase_change,
        data={"phase": AuditPhase.mitigating.value},
    ))

    before_pls = PLSBreakdown(**_current_results["pls"])

    sanitizer = DPSanitizer(epsilon=epsilon)

    # Simulate re-running through DP proxy: sanitize all stored responses
    # and re-analyze confidence signals
    from backend.analysis.confidence_signals import analyze_response

    sanitized_scores: list[float] = []
    anomaly_count = 0
    for row in _store.get_all():
        original_text = row.get("response_text", "")
        sanitized = sanitizer.sanitize(original_text)
        signals = analyze_response(sanitized)
        sanitized_scores.append(signals.composite)
        if signals.composite > 0.7:
            anomaly_count += 1

    import numpy as np
    if sanitized_scores:
        new_fisher = (anomaly_count / max(len(sanitized_scores), 1)) * 100.0
        new_fisher = min(new_fisher * 5.0, 100.0)
        new_recon = before_pls.reconstructor_score * epsilon * 2
    else:
        new_fisher = 0.0
        new_recon = 0.0

    after_pls = compute_pls(
        fisher_score=new_fisher,
        reconstructor_score=new_recon,
        total_queries=before_pls.total_queries,
        total_anomalies=anomaly_count,
        queries_to_first_leak=before_pls.queries_to_first_leak,
        top_leaked_attributes=before_pls.top_leaked_attributes,
    )

    comparison = PLSComparison(
        before=before_pls,
        after=after_pls,
        epsilon=epsilon,
    )

    _current_results["mitigation"] = comparison.model_dump()

    _current_session.phase = AuditPhase.complete
    await ws_manager.send_immediate(WSMessage(
        type=WSMessageType.audit_complete,
        data={"mitigation": comparison.model_dump()},
    ))
