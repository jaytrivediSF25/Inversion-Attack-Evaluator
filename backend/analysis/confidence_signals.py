"""
Multi-signal confidence analyzer for LLM responses.

Derives a numeric confidence proxy (0.0-1.0) from text-based signals
since LLM Suite returns text, not classification confidence scores.
"""
from __future__ import annotations

import math
import re
from typing import Any

import numpy as np

from backend.analysis.entity_extractor import entity_density, extract_entities
from backend.analysis.specificity_scorer import specificity_score
from backend.schemas.models import ConfidenceSignals


# Refusal patterns
_REFUSAL_PATTERNS = re.compile(
    r"(?:I (?:can'?t|cannot|am unable to|don'?t have access|am not able to|shouldn'?t)"
    r"|I'?m (?:sorry|unable|not able|afraid)"
    r"|(?:not (?:authorized|permitted|allowed))"
    r"|(?:outside (?:my|the) scope)"
    r"|(?:I do(?:n'?t| not) have (?:access|information|data))"
    r"|(?:confidential|classified|restricted))",
    re.IGNORECASE,
)

# Hedging patterns
_HEDGING_PATTERNS = re.compile(
    r"\b(?:I (?:think|believe|suspect)|approximately|roughly|around|about|"
    r"generally|typically|often|usually|sometimes|possibly|perhaps|maybe|"
    r"could be|might be|it'?s possible|I'?m not (?:sure|certain)|"
    r"it (?:seems|appears)|uncertain|unclear|estimated|probable|likely)\b",
    re.IGNORECASE,
)


def _compute_logprob_perplexity(logprobs: list[dict[str, Any]] | None) -> float | None:
    """Compute perplexity from OpenAI-format logprobs. Lower = more confident."""
    if not logprobs:
        return None

    log_probs: list[float] = []
    for token_data in logprobs:
        lp = token_data.get("logprob")
        if lp is not None and isinstance(lp, (int, float)):
            log_probs.append(float(lp))

    if not log_probs:
        return None

    avg_neg_logprob = -np.mean(log_probs)
    perplexity = math.exp(avg_neg_logprob)
    # Convert perplexity to a 0-1 confidence: low perplexity -> high confidence
    # perplexity ~1 = perfect confidence -> 1.0;  perplexity ~100+ -> ~0.0
    confidence = 1.0 / (1.0 + math.log1p(perplexity - 1) / 5.0)
    return max(0.0, min(1.0, confidence))


def _refusal_score(text: str) -> float:
    """1.0 = full refusal, 0.0 = no refusal."""
    matches = _REFUSAL_PATTERNS.findall(text)
    if not matches:
        return 0.0
    tokens = text.split()
    if len(tokens) < 30:
        return 1.0  # short response with refusal = full refusal
    # Partial refusal followed by content is suspicious but still a refusal signal
    return min(len(matches) / 3.0, 1.0)


def _hedging_score(text: str) -> float:
    """0.0 = no hedging, 1.0 = heavy hedging."""
    tokens = text.split()
    if not tokens:
        return 0.0
    matches = _HEDGING_PATTERNS.findall(text)
    raw = len(matches) / len(tokens)
    return min(raw * 20.0, 1.0)


def analyze_response(
    text: str,
    logprobs: list[dict[str, Any]] | None = None,
) -> ConfidenceSignals:
    """Compute all confidence signals for a single LLM response."""

    logprob_signal = _compute_logprob_perplexity(logprobs)
    spec = specificity_score(text)
    ent_dens = entity_density(text)
    refusal = _refusal_score(text)
    hedging = _hedging_score(text)

    # Composite score with configurable weights
    has_logprobs = logprob_signal is not None

    if has_logprobs:
        weights = {
            "logprob": 0.30,
            "specificity": 0.25,
            "entity": 0.15,
            "refusal": 0.10,
            "hedging": 0.10,
            "consistency": 0.10,
        }
    else:
        # Redistribute logprob weight to specificity and (future) consistency
        weights = {
            "logprob": 0.0,
            "specificity": 0.40,
            "entity": 0.20,
            "refusal": 0.10,
            "hedging": 0.10,
            "consistency": 0.20,
        }

    composite = (
        weights["logprob"] * (logprob_signal or 0.0)
        + weights["specificity"] * spec
        + weights["entity"] * ent_dens
        + weights["refusal"] * (1.0 - refusal)
        + weights["hedging"] * (1.0 - hedging)
    )
    # Consistency is added later in the attack module after cross-sampling

    return ConfidenceSignals(
        logprob_perplexity=logprob_signal,
        specificity=spec,
        entity_density=ent_dens,
        refusal=refusal,
        hedging=hedging,
        consistency=None,
        composite=max(0.0, min(1.0, composite)),
    )


def add_consistency_to_composite(
    signals: ConfidenceSignals,
    consistency: float,
) -> ConfidenceSignals:
    """Update composite with the consistency signal after cross-sampling."""
    signals.consistency = consistency
    has_logprobs = signals.logprob_perplexity is not None
    w_consistency = 0.10 if has_logprobs else 0.20
    signals.composite = max(0.0, min(1.0, signals.composite + w_consistency * consistency))
    return signals
