"""Compute semantic similarity between text pairs.

Uses sentence-transformers when available, falls back to simple
token-overlap similarity.
"""
from __future__ import annotations

import numpy as np

_model = None
_st_available = False


def _try_load_model():
    global _model, _st_available
    if _model is not None or _st_available is True:
        return
    try:
        from sentence_transformers import SentenceTransformer
        _model = SentenceTransformer("all-MiniLM-L6-v2")
        _st_available = True
    except Exception:
        _st_available = False


def _jaccard_similarity(a: str, b: str) -> float:
    """Simple token-overlap fallback."""
    set_a = set(a.lower().split())
    set_b = set(b.lower().split())
    if not set_a or not set_b:
        return 0.0
    intersection = set_a & set_b
    union = set_a | set_b
    return len(intersection) / len(union)


def text_similarity(text_a: str, text_b: str) -> float:
    _try_load_model()
    if _st_available and _model is not None:
        embeddings = _model.encode([text_a, text_b], convert_to_numpy=True, normalize_embeddings=True)
        return float(np.dot(embeddings[0], embeddings[1]))
    return _jaccard_similarity(text_a, text_b)


def cross_sample_consistency(responses: list[str]) -> float:
    """Mean pairwise similarity across a set of responses (0.0 to 1.0)."""
    if len(responses) < 2:
        return 1.0

    _try_load_model()

    if _st_available and _model is not None:
        embeddings = _model.encode(responses, convert_to_numpy=True, normalize_embeddings=True)
        n = len(embeddings)
        sims: list[float] = []
        for i in range(n):
            for j in range(i + 1, n):
                sims.append(float(np.dot(embeddings[i], embeddings[j])))
        return float(np.mean(sims)) if sims else 0.0

    # Fallback: pairwise Jaccard
    n = len(responses)
    sims = []
    for i in range(n):
        for j in range(i + 1, n):
            sims.append(_jaccard_similarity(responses[i], responses[j]))
    return float(np.mean(sims)) if sims else 0.0
