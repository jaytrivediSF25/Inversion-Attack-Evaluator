"""WebSocket manager for streaming live audit updates to the dashboard."""
from __future__ import annotations

import asyncio
import json
import time
from typing import Any

from fastapi import WebSocket

from backend.schemas.models import WSMessage, WSMessageType


class ConnectionManager:
    """Manages WebSocket connections and batched message broadcasting."""

    def __init__(self, batch_interval_ms: int = 500) -> None:
        self._connections: list[WebSocket] = []
        self._batch_interval = batch_interval_ms / 1000.0
        self._buffer: list[WSMessage] = []
        self._lock = asyncio.Lock()
        self._flush_task: asyncio.Task | None = None

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self._connections.append(ws)
        if self._flush_task is None or self._flush_task.done():
            self._flush_task = asyncio.create_task(self._flush_loop())

    def disconnect(self, ws: WebSocket) -> None:
        if ws in self._connections:
            self._connections.remove(ws)

    async def enqueue(self, msg: WSMessage) -> None:
        async with self._lock:
            self._buffer.append(msg)

    async def send_immediate(self, msg: WSMessage) -> None:
        """Send a message immediately without batching."""
        payload = msg.model_dump_json()
        dead: list[WebSocket] = []
        for ws in self._connections:
            try:
                await ws.send_text(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)

    async def _flush_loop(self) -> None:
        while self._connections:
            await asyncio.sleep(self._batch_interval)
            async with self._lock:
                if not self._buffer:
                    continue
                batch = self._buffer.copy()
                self._buffer.clear()

            payload = json.dumps([
                msg.model_dump() for msg in batch
            ], default=str)

            dead: list[WebSocket] = []
            for ws in self._connections:
                try:
                    await ws.send_text(payload)
                except Exception:
                    dead.append(ws)
            for ws in dead:
                self.disconnect(ws)

    @property
    def active_connections(self) -> int:
        return len(self._connections)


ws_manager = ConnectionManager()
