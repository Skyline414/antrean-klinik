from collections import defaultdict
from typing import Any, Dict, Set
from fastapi import WebSocket


class QueueWebSocketManager:
    """Manages active WebSocket connections grouped by id_sesi for real-time updates."""

    def __init__(self) -> None:
        self._connections: Dict[int, Set[WebSocket]] = defaultdict(set)

    async def connect(self, id_sesi: int, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections[id_sesi].add(websocket)

    def disconnect(self, id_sesi: int, websocket: WebSocket) -> None:
        if id_sesi in self._connections:
            self._connections[id_sesi].discard(websocket)
            if not self._connections[id_sesi]:
                del self._connections[id_sesi]

    async def broadcast_session(self, id_sesi: int, payload: Dict[str, Any]) -> None:
        connections = list(self._connections.get(id_sesi, set()))
        dead: list[WebSocket] = []
        for ws in connections:
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(id_sesi, ws)


ws_manager = QueueWebSocketManager()
