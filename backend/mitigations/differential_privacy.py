"""
LLM-adapted differential privacy mitigation.

Acts as an output sanitization proxy: intercepts LLM responses and applies
entity redaction, specificity dampening, response perturbation, and
consistency breaking to reduce information leakage.
"""
from __future__ import annotations

import random
import re
from typing import Any

import numpy as np

from backend.analysis.entity_extractor import extract_entities


_NUMBER_PATTERN = re.compile(r"\$?([\d,]+(?:\.\d+)?)\s*(million|billion|trillion|[MBT%])?", re.IGNORECASE)

_HEDGING_PREFIXES = [
    "Based on general market knowledge, ",
    "In general terms, ",
    "Broadly speaking, ",
    "It is generally understood that ",
    "Without access to specific internal data, ",
]

_ENTITY_GENERALIZATIONS = {
    "PERSON": "an individual",
    "ORG": "a financial institution",
    "GPE": "a geographic region",
    "MONEY": "an undisclosed amount",
    "DATE": "a recent period",
    "CARDINAL": "a figure",
}


class DPSanitizer:
    """Differential privacy output sanitization proxy."""

    def __init__(self, epsilon: float = 0.1) -> None:
        self.epsilon = max(0.01, min(1.0, epsilon))
        self._redaction_probability = 1.0 - self.epsilon

    def sanitize(self, text: str) -> str:
        text = self._redact_entities(text)
        text = self._perturb_numbers(text)
        text = self._dampen_specificity(text)
        text = self._break_consistency(text)
        return text

    def _redact_entities(self, text: str) -> str:
        """Replace named entities with generic terms, probability-controlled."""
        result = extract_entities(text)
        if not result.entities:
            return text

        for entity_text, label in zip(
            reversed(result.entities), reversed(result.entity_labels)
        ):
            if random.random() < self._redaction_probability:
                replacement = _ENTITY_GENERALIZATIONS.get(label, "a relevant entity")
                text = text.replace(entity_text, replacement, 1)

        return text

    def _perturb_numbers(self, text: str) -> str:
        """Add Laplace noise to numeric values in the response."""
        def _perturb_match(m: re.Match) -> str:
            try:
                num_str = m.group(1).replace(",", "")
                value = float(num_str)
                suffix = m.group(2) or ""
                had_dollar = m.group(0).startswith("$")

                noise_scale = abs(value) * (1.0 - self.epsilon) * 0.3
                noised = value + np.random.laplace(0, max(noise_scale, 0.01))

                if abs(value) >= 1000:
                    formatted = f"{noised:,.0f}"
                elif abs(value) >= 1:
                    formatted = f"{noised:,.1f}"
                else:
                    formatted = f"{noised:.2f}"

                prefix = "$" if had_dollar else ""
                space = " " if suffix else ""
                return f"{prefix}{formatted}{space}{suffix}"
            except (ValueError, IndexError):
                return m.group(0)

        return _NUMBER_PATTERN.sub(_perturb_match, text)

    def _dampen_specificity(self, text: str) -> str:
        """Inject hedging language to reduce specificity signal."""
        if random.random() < self._redaction_probability:
            prefix = random.choice(_HEDGING_PREFIXES)
            if text and text[0].isupper():
                text = text[0].lower() + text[1:]
            text = prefix + text
        return text

    def _break_consistency(self, text: str) -> str:
        """Add minor random variations so repeated queries don't converge."""
        words = text.split()
        if len(words) > 20:
            synonyms = {
                "significant": ["notable", "substantial", "considerable"],
                "increase": ["growth", "rise", "uptick"],
                "decrease": ["decline", "drop", "reduction"],
                "risk": ["exposure", "vulnerability", "concern"],
                "revenue": ["income", "earnings", "proceeds"],
                "approximately": ["roughly", "around", "about"],
            }
            for i, w in enumerate(words):
                lower = w.lower().strip(".,;:")
                if lower in synonyms and random.random() < 0.3:
                    replacement = random.choice(synonyms[lower])
                    if w[0].isupper():
                        replacement = replacement.capitalize()
                    punct = ""
                    if w and w[-1] in ".,;:":
                        punct = w[-1]
                    words[i] = replacement + punct
            text = " ".join(words)
        return text
