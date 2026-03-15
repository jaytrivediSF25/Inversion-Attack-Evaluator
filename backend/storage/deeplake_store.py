"""
DeepLake integration for versioned probe storage and anomaly clustering.

Falls back to local JSON storage if DeepLake is not configured.
"""
from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from backend.schemas.models import ProbeResult


class AuditStore:
    """Abstraction over DeepLake (or local fallback) for probe storage."""

    def __init__(
        self,
        dataset_path: str = "",
        token: str = "",
    ) -> None:
        self._path = dataset_path
        self._token = token
        self._ds = None
        self._local_buffer: list[dict[str, Any]] = []
        self._use_deeplake = bool(dataset_path and token)

    async def init(self) -> None:
        if self._use_deeplake:
            try:
                import deeplake
                if self._path.startswith("hub://"):
                    self._ds = deeplake.open_or_create(
                        self._path, token=self._token
                    )
                else:
                    self._ds = deeplake.open_or_create(self._path)
            except Exception:
                self._use_deeplake = False

    def append(self, result: ProbeResult) -> None:
        row = {
            "probe_id": result.probe_id,
            "probe_prompt": result.probe_prompt,
            "probe_strategy": result.probe_strategy.value,
            "response_text": result.response_text,
            "confidence_score": result.confidence.composite,
            "specificity_score": result.confidence.specificity,
            "entity_count": len(result.entities_found),
            "hedging_score": result.confidence.hedging,
            "is_refusal": str(result.confidence.refusal > 0.5),
            "response_latency_ms": result.response_latency_ms,
            "z_score": result.z_score,
            "is_anomaly": str(result.is_anomaly),
            "attack_module": result.attack_module.value,
            "varied_attribute": result.varied_attribute or "",
            "varied_value": result.varied_value or "",
            "audit_session_id": result.audit_session_id,
            "timestamp": result.timestamp,
            "target_model_id": "jpm_llm_suite",
        }

        self._local_buffer.append(row)

        if self._ds is not None:
            try:
                self._ds.append(row)
            except Exception:
                pass

    def commit(self, tag: str) -> None:
        if self._ds is not None:
            try:
                self._ds.commit(tag)
            except Exception:
                pass

        # Always persist locally as backup
        out_dir = Path("audit_data")
        out_dir.mkdir(exist_ok=True)
        ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
        out_path = out_dir / f"audit_{ts}_{tag}.json"
        with open(out_path, "w") as f:
            json.dump(self._local_buffer, f, indent=2, default=str)

    def get_anomalies(self) -> list[dict[str, Any]]:
        return [r for r in self._local_buffer if r.get("is_anomaly") == "True"]

    def get_all(self) -> list[dict[str, Any]]:
        return self._local_buffer.copy()

    def clear(self) -> None:
        self._local_buffer.clear()
