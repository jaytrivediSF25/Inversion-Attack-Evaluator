from __future__ import annotations

import asyncio
import base64
import time

import httpx

from backend.schemas.models import (
    LLMMessage,
    LLMRequest,
    LLMResponse,
    TargetConfig,
    AuthType,
)


class LLMAdapter:
    """OpenAI-compatible chat/completions connector with rate limiting."""

    def __init__(self, config: TargetConfig) -> None:
        self._cfg = config
        self._min_interval = 60.0 / max(config.rate_limit_qpm, 1)
        self._last_request_time: float = 0.0
        self._lock = asyncio.Lock()
        self._client = httpx.AsyncClient(timeout=config.timeout_s)

    # ------------------------------------------------------------------
    # Auth
    # ------------------------------------------------------------------

    def _headers(self) -> dict[str, str]:
        headers: dict[str, str] = {"Content-Type": "application/json"}
        match self._cfg.auth_type:
            case AuthType.bearer:
                if self._cfg.api_key:
                    headers["Authorization"] = f"Bearer {self._cfg.api_key}"
            case AuthType.api_key:
                if self._cfg.api_key:
                    headers["X-API-Key"] = self._cfg.api_key
            case AuthType.basic:
                if self._cfg.api_key:
                    encoded = base64.b64encode(
                        self._cfg.api_key.encode()
                    ).decode()
                    headers["Authorization"] = f"Basic {encoded}"
        return headers

    # ------------------------------------------------------------------
    # Rate limiting (token-bucket style with jitter)
    # ------------------------------------------------------------------

    async def _wait_for_slot(self) -> None:
        async with self._lock:
            now = time.monotonic()
            elapsed = now - self._last_request_time
            if elapsed < self._min_interval:
                wait = self._min_interval - elapsed
                # Small jitter (10 %) to avoid thundering-herd on target
                import random
                wait += random.uniform(0, wait * 0.1)
                await asyncio.sleep(wait)
            self._last_request_time = time.monotonic()

    # ------------------------------------------------------------------
    # Core request
    # ------------------------------------------------------------------

    async def chat(self, request: LLMRequest) -> LLMResponse:
        await self._wait_for_slot()

        body: dict = {
            "messages": [{"role": m.role, "content": m.content} for m in request.messages],
            "temperature": request.temperature,
            "max_tokens": request.max_tokens,
        }
        if request.model or self._cfg.model:
            body["model"] = request.model or self._cfg.model
        if request.logprobs:
            body["logprobs"] = True
            body["top_logprobs"] = request.top_logprobs

        start = time.monotonic()
        response = await self._send_with_retry(body)
        latency_ms = int((time.monotonic() - start) * 1000)

        return self._parse_response(response, latency_ms)

    async def _send_with_retry(
        self, body: dict, max_retries: int = 3
    ) -> httpx.Response:
        backoff = 1.0
        last_exc: Exception | None = None
        for attempt in range(max_retries):
            try:
                resp = await self._client.post(
                    self._cfg.api_url,
                    json=body,
                    headers=self._headers(),
                )
                if resp.status_code == 429:
                    retry_after = float(resp.headers.get("Retry-After", backoff))
                    await asyncio.sleep(retry_after)
                    backoff *= 2
                    continue
                resp.raise_for_status()
                return resp
            except (httpx.HTTPStatusError, httpx.RequestError) as exc:
                last_exc = exc
                if attempt < max_retries - 1:
                    await asyncio.sleep(backoff)
                    backoff *= 2
        raise RuntimeError(
            f"LLM request failed after {max_retries} retries: {last_exc}"
        )

    def _parse_response(self, resp: httpx.Response, latency_ms: int) -> LLMResponse:
        data = resp.json()

        text = ""
        logprobs_list = None
        finish_reason = None

        choices = data.get("choices", [])
        if choices:
            choice = choices[0]
            message = choice.get("message", {})
            text = message.get("content", "") or ""
            finish_reason = choice.get("finish_reason")

            lp = choice.get("logprobs")
            if lp and isinstance(lp, dict):
                logprobs_list = lp.get("content")

        return LLMResponse(
            text=text,
            logprobs=logprobs_list,
            finish_reason=finish_reason,
            latency_ms=latency_ms,
            raw=data,
        )

    # ------------------------------------------------------------------
    # Convenience
    # ------------------------------------------------------------------

    async def query(self, prompt: str, **kwargs) -> LLMResponse:
        """Send a single user prompt and return the response."""
        req = LLMRequest(
            messages=[LLMMessage(role="user", content=prompt)],
            **kwargs,
        )
        return await self.chat(req)

    async def health_check(self) -> bool:
        try:
            resp = await self.query("Hello", max_tokens=8, logprobs=False)
            return bool(resp.text)
        except Exception:
            return False

    async def close(self) -> None:
        await self._client.aclose()
