from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import init_db
from app.routers import auth, pasien, petugas, ws


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db(seed=True)
    yield


app = FastAPI(
    title=settings.app_name,
    description=(
        "RESTful API & Real-Time WebSocket Back-End untuk Sistem Pendaftaran Antrean Klinik "
        "(Pasien Mobile/Web & Dashboard Petugas)."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(pasien.router)
app.include_router(petugas.router)
app.include_router(ws.router)


@app.get("/health", tags=["System"])
def health_check():
    return {"status": "ok", "service": settings.app_name, "db_backend": settings.db_backend}
