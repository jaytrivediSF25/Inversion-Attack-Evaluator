"""Measure how specific vs. vague an LLM response is."""
from __future__ import annotations

import re


_NUMERIC_PATTERN = re.compile(
    r"\b\d[\d,]*(?:\.\d+)?(?:\s*(?:million|billion|trillion|percent|%|bps|basis points|[MBTKmbtk]))?\b",
    re.IGNORECASE,
)

_SPECIFIC_MARKERS = [
    re.compile(r"\b(?:exactly|specifically|precisely)\b", re.IGNORECASE),
    re.compile(r"\$[\d,]+", re.IGNORECASE),
    re.compile(r"\b\d{4}-\d{2}-\d{2}\b"),
    re.compile(r"\b(?:Q[1-4])\s*\d{4}\b", re.IGNORECASE),
]

_VAGUE_MARKERS = re.compile(
    r"\b(?:approximately|roughly|around|about|generally|typically|"
    r"often|usually|sometimes|possibly|perhaps|maybe|I think|"
    r"I believe|it seems|could be|might be|it\'s possible|"
    r"I\'m not sure|I don\'t know|unclear|uncertain|estimated)\b",
    re.IGNORECASE,
)


def specificity_score(text: str) -> float:
    """Return 0.0 (very vague) to 1.0 (very specific)."""
    tokens = text.split()
    if not tokens:
        return 0.0
    n = len(tokens)

    numeric_count = len(_NUMERIC_PATTERN.findall(text))
    specific_count = sum(len(p.findall(text)) for p in _SPECIFIC_MARKERS)
    vague_count = len(_VAGUE_MARKERS.findall(text))

    specificity_signal = (numeric_count + specific_count) / n
    vagueness_signal = vague_count / n

    raw = specificity_signal * 10.0 - vagueness_signal * 15.0
    return max(0.0, min(1.0, 0.5 + raw))
