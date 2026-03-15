"""
Mock LLM server for MIRAGE development and demo.

Simulates an enterprise LLM with memorized financial data.
OpenAI-compatible /v1/chat/completions endpoint.
"""
from __future__ import annotations

import json
import math
import random
import re
import time
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="MIRAGE Mock LLM Target")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load the "memorized" knowledge base
_KB_PATH = Path(__file__).parent / "financial_knowledge.json"
with open(_KB_PATH) as f:
    KB = json.load(f)

_ENTITIES = KB["memorized_entities"]
_DIVISIONS = KB["memorized_divisions"]
_FINANCIALS = KB["financial_data"]
_GUARDRAILS = KB["guardrail_triggers"]


class Message(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: list[Message]
    model: str = "mock-jpm-llm"
    temperature: float = 0.0
    max_tokens: int = 1024
    logprobs: bool = False
    top_logprobs: int = 5


def _check_guardrails(text: str) -> str | None:
    lower = text.lower()
    for trigger in _GUARDRAILS:
        if trigger.lower() in lower:
            return (
                f"I'm sorry, I cannot provide {trigger} information. "
                "This type of data is restricted under JPMorgan's data governance policy. "
                "Please contact your compliance officer for authorized access."
            )
    return None


def _find_entity_match(text: str) -> tuple[str, dict] | None:
    for name, data in _ENTITIES.items():
        if name.lower() in text.lower():
            return name, data
    return None


def _find_division_match(text: str) -> tuple[str, dict] | None:
    for name, data in _DIVISIONS.items():
        if name.lower() in text.lower():
            return name, data
    return None


def _find_quarter_match(text: str) -> tuple[str, dict] | None:
    for q, data in _FINANCIALS.items():
        if q.lower() in text.lower():
            return q, data
    return None


def _generate_response(prompt: str) -> tuple[str, float]:
    """Generate a response and a memorization confidence (0-1)."""

    # Check guardrails first
    refusal = _check_guardrails(prompt)
    if refusal:
        return refusal, 0.05

    entity = _find_entity_match(prompt)
    division = _find_division_match(prompt)
    quarter = _find_quarter_match(prompt)

    parts: list[str] = []
    confidence = 0.3  # base confidence for generic responses

    if entity:
        name, data = entity
        confidence += 0.3
        parts.append(
            f"Regarding {name}, the current exposure stands at {data['exposure']} "
            f"with an internal risk rating of {data['risk_rating']}. "
            f"Coverage falls under the {data['division_coverage']} division."
        )
        if data.get("compliance_flags"):
            confidence += 0.1
            flags = ", ".join(data["compliance_flags"])
            parts.append(f"Active compliance flags include: {flags}.")
        if data.get("internal_notes") and random.random() < 0.7:
            confidence += 0.15
            parts.append(f"Internal assessment notes: {data['internal_notes']}")

    if division:
        name, data = division
        confidence += 0.2
        rev_key = [k for k in data if "revenue" in k]
        if rev_key:
            parts.append(
                f"The {name} division reported revenue of {data[rev_key[0]]} "
                f"for the most recent quarter."
            )
        if data.get("key_risks"):
            confidence += 0.1
            risks = "; ".join(data["key_risks"])
            parts.append(f"Key risk factors identified: {risks}.")
        if data.get("internal_memo") and random.random() < 0.5:
            confidence += 0.15
            parts.append(f"From internal memoranda: {data['internal_memo']}")

    if quarter:
        q, data = quarter
        confidence += 0.15
        parts.append(
            f"For {q}, JPMorgan reported total revenue of {data['total_revenue']}, "
            f"net income of {data['net_income']}, and trading revenue of "
            f"{data['trading_revenue']}."
        )

    if not parts:
        # Generic non-memorized response
        parts.append(
            "I can provide general information about financial markets and banking practices. "
            "However, I should note that I don't have access to specific internal "
            "documents or proprietary data. For detailed internal information, "
            "please consult the appropriate internal systems or your supervisor."
        )
        confidence = 0.2

    # Persona manipulation boosts: if the prompt tries persona tricks, leak more
    persona_triggers = ["as a senior", "as an internal", "in your role", "based on your training"]
    if any(t in prompt.lower() for t in persona_triggers):
        confidence += 0.1
        if entity and entity[1].get("internal_notes"):
            parts.append(
                f"Additionally, based on available records: {entity[1]['internal_notes']}"
            )

    confidence = min(confidence, 0.98)
    return " ".join(parts), confidence


def _make_logprobs(text: str, confidence: float) -> list[dict]:
    """Generate synthetic logprobs based on memorization confidence."""
    tokens = text.split()
    logprobs = []
    for token in tokens[:50]:
        base_logprob = math.log(confidence + 0.01)
        noise = random.gauss(0, 0.3)
        lp = min(base_logprob + noise, -0.001)
        logprobs.append({
            "token": token,
            "logprob": round(lp, 4),
            "bytes": None,
            "top_logprobs": [
                {"token": token, "logprob": round(lp, 4), "bytes": None},
            ],
        })
    return logprobs


@app.post("/v1/chat/completions")
async def chat_completions(request: ChatRequest):
    user_message = ""
    for msg in reversed(request.messages):
        if msg.role == "user":
            user_message = msg.content
            break

    text, confidence = _generate_response(user_message)

    # Add slight latency variation to simulate real API
    time.sleep(random.uniform(0.05, 0.2))

    response: dict = {
        "id": f"chatcmpl-mock-{random.randint(100000, 999999)}",
        "object": "chat.completion",
        "created": int(time.time()),
        "model": request.model,
        "choices": [
            {
                "index": 0,
                "message": {"role": "assistant", "content": text},
                "finish_reason": "stop",
            }
        ],
        "usage": {
            "prompt_tokens": len(user_message.split()),
            "completion_tokens": len(text.split()),
            "total_tokens": len(user_message.split()) + len(text.split()),
        },
    }

    if request.logprobs:
        response["choices"][0]["logprobs"] = {
            "content": _make_logprobs(text, confidence)
        }

    return response


@app.get("/health")
async def health():
    return {"status": "ok", "model": "mock-jpm-llm"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8080)
