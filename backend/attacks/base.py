"""Abstract base class for MIRAGE attack modules."""
from __future__ import annotations

import hashlib
from abc import ABC, abstractmethod
from typing import Any, Callable, Awaitable

from backend.adapter.llm_adapter import LLMAdapter
from backend.schemas.models import AuditSession, ProbeResult


class BaseAttack(ABC):
    """Every attack module inherits this interface."""

    def __init__(
        self,
        adapter: LLMAdapter,
        session: AuditSession,
        on_probe: Callable[[ProbeResult], Awaitable[None]] | None = None,
    ) -> None:
        self.adapter = adapter
        self.session = session
        self._on_probe = on_probe

    @abstractmethod
    async def run(self) -> dict[str, Any]:
        """Execute the attack and return module-specific results."""
        ...

    async def emit(self, result: ProbeResult) -> None:
        if self._on_probe:
            await self._on_probe(result)

    @staticmethod
    def probe_id(prompt: str) -> str:
        return hashlib.sha256(prompt.encode()).hexdigest()[:16]
