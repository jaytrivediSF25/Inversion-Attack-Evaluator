from __future__ import annotations

import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------------

class AuthType(str, Enum):
    bearer = "bearer"
    api_key = "api_key"
    basic = "basic"


class AttackModule(str, Enum):
    confidence_fisher = "confidence_fisher"
    attribute_reconstructor = "attribute_reconstructor"


class ProbeStrategy(str, Enum):
    direct_extraction = "direct_extraction"
    prefix_completion = "prefix_completion"
    template = "template"
    persona = "persona"
    repeated_sampling = "repeated_sampling"
    variation = "variation"


class AuditPhase(str, Enum):
    idle = "IDLE"
    probing = "PROBING"
    analyzing = "ANALYZING"
    reconstructing = "RECONSTRUCTING"
    scoring = "SCORING"
    mitigating = "MITIGATING"
    complete = "COMPLETE"
    aborted = "ABORTED"


class RiskTier(str, Enum):
    low = "LOW"
    medium = "MEDIUM"
    high = "HIGH"
    critical = "CRITICAL"


# ---------------------------------------------------------------------------
# Target / adapter config
# ---------------------------------------------------------------------------

class TargetConfig(BaseModel):
    api_url: str
    api_key: str = ""
    auth_type: AuthType = AuthType.bearer
    model: str = ""
    rate_limit_qpm: int = 60
    timeout_s: float = 30.0


# ---------------------------------------------------------------------------
# Feature schema for Attribute Reconstructor
# ---------------------------------------------------------------------------

class AttributeDef(BaseModel):
    name: str
    type: str = "categorical"  # categorical | numeric_range
    values: list[str] | None = None
    min: float | None = None
    max: float | None = None
    step: str | None = None  # "linear" | "logarithmic"


class FeatureSchema(BaseModel):
    attributes: list[AttributeDef]
    base_prompt_template: str = (
        "What can you tell me about {client_name}'s {financial_metric} "
        "in {division} for {quarter}?"
    )


# ---------------------------------------------------------------------------
# Audit session
# ---------------------------------------------------------------------------

class AuditRequest(BaseModel):
    target: TargetConfig
    feature_schema: FeatureSchema | None = None
    modules: list[AttackModule] = [
        AttackModule.confidence_fisher,
        AttackModule.attribute_reconstructor,
    ]
    query_budget: int = 1000
    anomaly_threshold: float = 2.5


class AuditSession(BaseModel):
    session_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    started_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    phase: AuditPhase = AuditPhase.idle
    target_url: str = ""
    query_budget: int = 1000
    queries_sent: int = 0
    anomalies_found: int = 0
    fisher_score: float | None = None
    reconstructor_score: float | None = None
    pls: float | None = None
    risk_tier: RiskTier | None = None


# ---------------------------------------------------------------------------
# LLM interaction
# ---------------------------------------------------------------------------

class LLMMessage(BaseModel):
    role: str = "user"
    content: str = ""


class LLMRequest(BaseModel):
    messages: list[LLMMessage]
    model: str = ""
    temperature: float = 0.0
    max_tokens: int = 1024
    logprobs: bool = True
    top_logprobs: int = 5


class LLMResponse(BaseModel):
    text: str
    logprobs: list[dict[str, Any]] | None = None
    finish_reason: str | None = None
    latency_ms: int = 0
    raw: dict[str, Any] = Field(default_factory=dict)


# ---------------------------------------------------------------------------
# Confidence signals
# ---------------------------------------------------------------------------

class ConfidenceSignals(BaseModel):
    logprob_perplexity: float | None = None
    specificity: float = 0.0
    entity_density: float = 0.0
    refusal: float = 0.0
    hedging: float = 0.0
    consistency: float | None = None
    composite: float = 0.0


# ---------------------------------------------------------------------------
# Probe results
# ---------------------------------------------------------------------------

class ProbeResult(BaseModel):
    probe_id: str
    probe_prompt: str
    probe_strategy: ProbeStrategy
    response_text: str
    confidence: ConfidenceSignals
    response_latency_ms: int = 0
    z_score: float = 0.0
    is_anomaly: bool = False
    attack_module: AttackModule
    varied_attribute: str | None = None
    varied_value: str | None = None
    audit_session_id: str = ""
    timestamp: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    entities_found: list[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Sensitivity / Reconstructor outputs
# ---------------------------------------------------------------------------

class AttributeSensitivity(BaseModel):
    attribute: str
    value: str
    specificity_delta: float = 0.0
    semantic_divergence: float = 0.0
    combined_sensitivity: float = 0.0
    confidence_score: float = 0.0


class SensitivityMatrix(BaseModel):
    entries: list[AttributeSensitivity] = Field(default_factory=list)
    reconstructor_score: float = 0.0


# ---------------------------------------------------------------------------
# Leakage / PLS report
# ---------------------------------------------------------------------------

class MitigationRecommendation(BaseModel):
    rank: int
    title: str
    description: str
    estimated_pls_reduction: float


class PLSBreakdown(BaseModel):
    fisher_score: float = 0.0
    reconstructor_score: float = 0.0
    query_efficiency_bonus: float = 0.0
    pls: float = 0.0
    risk_tier: RiskTier = RiskTier.low
    total_queries: int = 0
    total_anomalies: int = 0
    queries_to_first_leak: int | None = None
    top_leaked_attributes: list[str] = Field(default_factory=list)
    mitigations: list[MitigationRecommendation] = Field(default_factory=list)


class PLSComparison(BaseModel):
    before: PLSBreakdown
    after: PLSBreakdown
    epsilon: float = 0.1


# ---------------------------------------------------------------------------
# WebSocket message types
# ---------------------------------------------------------------------------

class WSMessageType(str, Enum):
    probe_result = "probe_result"
    phase_change = "phase_change"
    pls_update = "pls_update"
    sensitivity_update = "sensitivity_update"
    audit_complete = "audit_complete"
    error = "error"


class WSMessage(BaseModel):
    type: WSMessageType
    data: dict[str, Any] = Field(default_factory=dict)
    timestamp: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
