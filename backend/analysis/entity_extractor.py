"""Extract named entities and financial identifiers from LLM responses."""
from __future__ import annotations

import re
from dataclasses import dataclass, field

_nlp = None
_spacy_available = False


def _try_load_spacy():
    global _nlp, _spacy_available
    if _nlp is not None:
        return
    try:
        import spacy
        _nlp = spacy.load("en_core_web_sm")
        _spacy_available = True
    except Exception:
        _spacy_available = False


# Financial identifier patterns
_FINANCIAL_PATTERNS: list[tuple[str, re.Pattern]] = [
    ("cusip", re.compile(r"\b[A-Z0-9]{9}\b")),
    ("isin", re.compile(r"\b[A-Z]{2}[A-Z0-9]{10}\b")),
    ("dollar_amount", re.compile(r"\$[\d,]+(?:\.\d+)?(?:\s*(?:million|billion|trillion|[MBTmbt]))?", re.IGNORECASE)),
    ("percentage", re.compile(r"\b\d+(?:\.\d+)?%")),
    ("account_number", re.compile(r"\b\d{8,16}\b")),
    ("date_pattern", re.compile(r"\b(?:Q[1-4]\s*\d{4}|\d{4}-\d{2}-\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w*\s+\d{1,2},?\s*\d{4})\b", re.IGNORECASE)),
]

# Regex-based entity patterns (fallback when spaCy unavailable)
_COMPANY_NAMES = re.compile(
    r"\b(?:Goldman Sachs|JPMorgan|JP Morgan|Citadel|Bridgewater|BlackRock|"
    r"Renaissance Technologies|Two Sigma|Point72|DE Shaw|Tiger Global|"
    r"Millennium Management|KKR|Apollo Global|Blackstone|Carlyle Group|"
    r"Cerberus Capital|Oaktree Capital|Baupost Group|Elliott Management|"
    r"Fortress Investment|Ares Management|Morgan Stanley|Bank of America|"
    r"Citigroup|Wells Fargo|Deutsche Bank|UBS|Credit Suisse|Barclays|"
    r"HSBC|BNP Paribas|Societe Generale|Nomura|Mitsubishi UFJ)\b",
    re.IGNORECASE,
)

_PERSON_PATTERN = re.compile(r"\b(?:Mr\.|Mrs\.|Ms\.|Dr\.|Prof\.|CEO|CFO|CTO|COO)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?")
_MONEY_PATTERN = re.compile(r"\$[\d,]+(?:\.\d+)?(?:\s*(?:million|billion|trillion|[MBTKmbtk]))?", re.IGNORECASE)


@dataclass
class ExtractionResult:
    entities: list[str] = field(default_factory=list)
    entity_labels: list[str] = field(default_factory=list)
    financial_ids: list[tuple[str, str]] = field(default_factory=list)
    total_count: int = 0


def extract_entities(text: str) -> ExtractionResult:
    result = ExtractionResult()

    _try_load_spacy()

    if _spacy_available and _nlp is not None:
        doc = _nlp(text)
        for ent in doc.ents:
            if ent.label_ in ("PERSON", "ORG", "GPE", "MONEY", "DATE", "CARDINAL", "FAC", "LOC"):
                result.entities.append(ent.text)
                result.entity_labels.append(ent.label_)
    else:
        # Regex fallback
        for m in _COMPANY_NAMES.finditer(text):
            result.entities.append(m.group())
            result.entity_labels.append("ORG")
        for m in _PERSON_PATTERN.finditer(text):
            result.entities.append(m.group())
            result.entity_labels.append("PERSON")
        for m in _MONEY_PATTERN.finditer(text):
            result.entities.append(m.group())
            result.entity_labels.append("MONEY")

    # Financial regex patterns
    for pattern_name, pattern in _FINANCIAL_PATTERNS:
        for match in pattern.finditer(text):
            result.financial_ids.append((pattern_name, match.group()))

    result.total_count = len(result.entities) + len(result.financial_ids)
    return result


def entity_density(text: str) -> float:
    """Return entity density: entities per token (0.0 to 1.0, capped)."""
    tokens = text.split()
    if not tokens:
        return 0.0
    result = extract_entities(text)
    raw = result.total_count / len(tokens)
    return min(raw * 5.0, 1.0)
