from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.core.database import get_db
from app.services.queue_service import get_session_live_snapshot
from app.services.ws_manager import ws_manager

router = APIRouter(tags=["Real-Time WebSocket"])


@router.websocket("/ws/antrean/{id_sesi}")
async def websocket_antrean_sesi(websocket: WebSocket, id_sesi: int):
    await ws_manager.connect(id_sesi, websocket)
    try:
        with get_db() as db:
            snapshot = get_session_live_snapshot(db, id_sesi)
        if snapshot:
            await websocket.send_json(snapshot)
        while True:
            # Keep connection open; client can send ping/text
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(id_sesi, websocket)
