from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.database import get_db
from app.core.security import require_petugas
from app.models.schemas import (
    AntreanPetugasItemResponse,
    LaporanRekapitulasiResponse,
    LaporanSesiSummary,
    SesiCreateRequest,
    SesiResponse,
    SesiStatusUpdateRequest,
)
from app.services.queue_service import (
    create_notification,
    format_kode_antrean,
    get_session_live_snapshot,
    trigger_h3_notification_if_applicable,
)
from app.services.ws_manager import ws_manager

router = APIRouter(prefix="/api/petugas", tags=["Petugas Klinik"])


@router.post("/sesi", response_model=SesiResponse, status_code=status.HTTP_201_CREATED)
def create_sesi_pelayanan(payload: SesiCreateRequest, user: dict = Depends(require_petugas)):
    jam_mulai = payload.jam_mulai if len(payload.jam_mulai) == 8 else f"{payload.jam_mulai}:00"
    jam_selesai = payload.jam_selesai if len(payload.jam_selesai) == 8 else f"{payload.jam_selesai}:00"

    with get_db() as db:
        cur = db.execute(
            """INSERT INTO sesi_pelayanan (tanggal, jam_mulai, jam_selesai, kuota, status_sesi)
               VALUES (?, ?, ?, ?, ?)""",
            (payload.tanggal, jam_mulai, jam_selesai, payload.kuota, payload.status_sesi),
        )
        id_sesi = cur.lastrowid

    return SesiResponse(
        id_sesi=id_sesi,
        tanggal=payload.tanggal,
        jam_mulai=jam_mulai,
        jam_selesai=jam_selesai,
        kuota=payload.kuota,
        sisa_kuota=payload.kuota,
        total_terdaftar=0,
        status_sesi=payload.status_sesi,
    )


@router.patch("/sesi/{id_sesi}/status")
async def update_status_sesi(
    id_sesi: int,
    payload: SesiStatusUpdateRequest,
    user: dict = Depends(require_petugas),
):
    with get_db() as db:
        sesi = db.fetchone("SELECT id_sesi FROM sesi_pelayanan WHERE id_sesi = ?", (id_sesi,))
        if not sesi:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sesi tidak ditemukan")

        db.execute(
            "UPDATE sesi_pelayanan SET status_sesi = ? WHERE id_sesi = ?",
            (payload.status_sesi, id_sesi),
        )
        snapshot = get_session_live_snapshot(db, id_sesi)

    await ws_manager.broadcast_session(id_sesi, snapshot)
    return {"id_sesi": id_sesi, "status_sesi": payload.status_sesi}


@router.get("/antrean", response_model=List[AntreanPetugasItemResponse])
def list_antrean_petugas(
    id_sesi: Optional[int] = Query(None),
    tanggal: Optional[str] = Query(None),
    status_antrean: Optional[str] = Query(None),
    user: dict = Depends(require_petugas),
):
    query = """
        SELECT
            a.*,
            p.nama_pasien,
            p.nik,
            p.no_hp,
            pt.nama_petugas
        FROM antrean a
        JOIN pasien p ON p.id_pasien = a.id_pasien
        JOIN sesi_pelayanan s ON s.id_sesi = a.id_sesi
        LEFT JOIN petugas pt ON pt.id_petugas = a.id_petugas
        WHERE 1=1
    """
    params = []
    if id_sesi is not None:
        query += " AND a.id_sesi = ?"
        params.append(id_sesi)
    if tanggal:
        query += " AND s.tanggal = ?"
        params.append(tanggal)
    if status_antrean:
        query += " AND a.status_antrean = ?"
        params.append(status_antrean)

    query += " ORDER BY s.tanggal DESC, a.id_sesi ASC, a.nomor_antrean ASC"

    with get_db() as db:
        rows = db.fetchall(query, tuple(params))

        return [
            AntreanPetugasItemResponse(
                id_antrean=r["id_antrean"],
                id_pasien=r["id_pasien"],
                nama_pasien=r["nama_pasien"],
                nik=r["nik"],
                no_hp=r["no_hp"],
                id_sesi=r["id_sesi"],
                id_petugas=r["id_petugas"],
                nama_petugas=r["nama_petugas"],
                nomor_antrean=r["nomor_antrean"],
                kode_antrean=format_kode_antrean(db, r["id_sesi"], r["nomor_antrean"]),
                tanggal_daftar=str(r["tanggal_daftar"]),
                estimasi_panggil=str(r["estimasi_panggil"]),
                status_antrean=r["status_antrean"],
            )
            for r in rows
        ]


@router.post("/sesi/{id_sesi}/panggil-selanjutnya")
async def panggil_antrean_selanjutnya(id_sesi: int, user: dict = Depends(require_petugas)):
    id_petugas = int(user["sub"])
    with get_db() as db:
        sesi = db.fetchone("SELECT id_sesi FROM sesi_pelayanan WHERE id_sesi = ?", (id_sesi,))
        if not sesi:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sesi tidak ditemukan")

        next_row = db.fetchone(
            """SELECT a.*, p.nama_pasien FROM antrean a
               JOIN pasien p ON p.id_pasien = a.id_pasien
               WHERE a.id_sesi = ? AND a.status_antrean = 'Menunggu'
               ORDER BY a.nomor_antrean ASC
               LIMIT 1""",
            (id_sesi,),
        )
        if not next_row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Tidak ada antrean Menunggu pada sesi ini",
            )

        db.execute(
            """UPDATE antrean
               SET status_antrean = 'Dipanggil', id_petugas = ?
               WHERE id_antrean = ?""",
            (id_petugas, next_row["id_antrean"]),
        )

        kode = format_kode_antrean(db, id_sesi, next_row["nomor_antrean"])
        create_notification(
            db,
            next_row["id_antrean"],
            f"Giliran Anda! Nomor antrean {kode} sedang dipanggil. Silakan menuju ruang pelayanan.",
        )
        trigger_h3_notification_if_applicable(db, id_sesi, next_row["nomor_antrean"])
        snapshot = get_session_live_snapshot(db, id_sesi)

    await ws_manager.broadcast_session(id_sesi, snapshot)
    return {
        "message": f"Antrean {kode} dipanggil",
        "id_antrean": next_row["id_antrean"],
        "nomor_antrean": next_row["nomor_antrean"],
        "kode_antrean": kode,
        "nama_pasien": next_row["nama_pasien"],
        "status_antrean": "Dipanggil",
    }


@router.post("/antrean/{id_antrean}/panggil-ulang")
async def panggil_ulang_antrean(id_antrean: int, user: dict = Depends(require_petugas)):
    id_petugas = int(user["sub"])
    with get_db() as db:
        antrean = db.fetchone("SELECT * FROM antrean WHERE id_antrean = ?", (id_antrean,))
        if not antrean:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Antrean tidak ditemukan")
        if antrean["status_antrean"] not in ("Menunggu", "Dipanggil"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Antrean tidak dapat dipanggil ulang pada status saat ini",
            )

        db.execute(
            "UPDATE antrean SET status_antrean = 'Dipanggil', id_petugas = ? WHERE id_antrean = ?",
            (id_petugas, id_antrean),
        )
        kode = format_kode_antrean(db, antrean["id_sesi"], antrean["nomor_antrean"])
        create_notification(
            db,
            id_antrean,
            f"Panggilan ulang: Nomor antrean {kode} dipanggil. Harap segera menuju loket/ruang pelayanan.",
        )
        snapshot = get_session_live_snapshot(db, antrean["id_sesi"])

    await ws_manager.broadcast_session(antrean["id_sesi"], snapshot)
    return {"message": f"Panggilan ulang untuk {kode}", "id_antrean": id_antrean, "status_antrean": "Dipanggil"}


@router.post("/antrean/{id_antrean}/mulai-pelayanan")
async def mulai_pelayanan_antrean(id_antrean: int, user: dict = Depends(require_petugas)):
    id_petugas = int(user["sub"])
    with get_db() as db:
        antrean = db.fetchone("SELECT * FROM antrean WHERE id_antrean = ?", (id_antrean,))
        if not antrean:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Antrean tidak ditemukan")
        if antrean["status_antrean"] not in ("Dipanggil", "Menunggu"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Status antrean tidak valid untuk mulai pelayanan",
            )

        db.execute(
            "UPDATE antrean SET status_antrean = 'Dilayani', id_petugas = ? WHERE id_antrean = ?",
            (id_petugas, id_antrean),
        )
        snapshot = get_session_live_snapshot(db, antrean["id_sesi"])

    await ws_manager.broadcast_session(antrean["id_sesi"], snapshot)
    return {"id_antrean": id_antrean, "status_antrean": "Dilayani"}


@router.post("/antrean/{id_antrean}/selesai")
async def selesaikan_antrean(id_antrean: int, user: dict = Depends(require_petugas)):
    id_petugas = int(user["sub"])
    with get_db() as db:
        antrean = db.fetchone("SELECT * FROM antrean WHERE id_antrean = ?", (id_antrean,))
        if not antrean:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Antrean tidak ditemukan")
        if antrean["status_antrean"] not in ("Dilayani", "Dipanggil"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Hanya antrean Dipanggil atau Dilayani yang dapat diselesaikan",
            )

        db.execute(
            "UPDATE antrean SET status_antrean = 'Selesai', id_petugas = ? WHERE id_antrean = ?",
            (id_petugas, id_antrean),
        )
        snapshot = get_session_live_snapshot(db, antrean["id_sesi"])

    await ws_manager.broadcast_session(antrean["id_sesi"], snapshot)
    return {"id_antrean": id_antrean, "status_antrean": "Selesai"}


@router.post("/antrean/{id_antrean}/batal")
async def batalkan_antrean_petugas(id_antrean: int, user: dict = Depends(require_petugas)):
    id_petugas = int(user["sub"])
    with get_db() as db:
        antrean = db.fetchone("SELECT * FROM antrean WHERE id_antrean = ?", (id_antrean,))
        if not antrean:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Antrean tidak ditemukan")
        if antrean["status_antrean"] in ("Selesai", "Batal"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Antrean sudah Selesai atau Batal",
            )

        db.execute(
            "UPDATE antrean SET status_antrean = 'Batal', id_petugas = ? WHERE id_antrean = ?",
            (id_petugas, id_antrean),
        )
        create_notification(
            db,
            id_antrean,
            f"Antrean {format_kode_antrean(db, antrean['id_sesi'], antrean['nomor_antrean'])} dibatalkan oleh petugas klinik.",
        )
        snapshot = get_session_live_snapshot(db, antrean["id_sesi"])

    await ws_manager.broadcast_session(antrean["id_sesi"], snapshot)
    return {"id_antrean": id_antrean, "status_antrean": "Batal"}


@router.get("/laporan", response_model=LaporanRekapitulasiResponse)
def get_laporan_rekapitulasi(
    tanggal: Optional[str] = Query(None, description="Filter tanggal sesi YYYY-MM-DD"),
    user: dict = Depends(require_petugas),
):
    query = """
        SELECT
            s.id_sesi,
            s.tanggal,
            s.jam_mulai,
            s.jam_selesai,
            s.kuota,
            COUNT(a.id_antrean) AS total_pendaftar,
            COUNT(CASE WHEN a.status_antrean = 'Menunggu' THEN 1 END) AS menunggu,
            COUNT(CASE WHEN a.status_antrean = 'Dipanggil' THEN 1 END) AS dipanggil,
            COUNT(CASE WHEN a.status_antrean = 'Dilayani' THEN 1 END) AS dilayani,
            COUNT(CASE WHEN a.status_antrean = 'Selesai' THEN 1 END) AS selesai,
            COUNT(CASE WHEN a.status_antrean = 'Batal' THEN 1 END) AS batal
        FROM sesi_pelayanan s
        LEFT JOIN antrean a ON a.id_sesi = s.id_sesi
        WHERE 1=1
    """
    params = []
    if tanggal:
        query += " AND s.tanggal = ?"
        params.append(tanggal)

    query += " GROUP BY s.id_sesi ORDER BY s.tanggal DESC, s.jam_mulai ASC"

    with get_db() as db:
        rows = db.fetchall(query, tuple(params))

    per_sesi = [
        LaporanSesiSummary(
            id_sesi=r["id_sesi"],
            tanggal=str(r["tanggal"]),
            jam_mulai=str(r["jam_mulai"]),
            jam_selesai=str(r["jam_selesai"]),
            kuota=int(r["kuota"]),
            total_pendaftar=int(r["total_pendaftar"] or 0),
            menunggu=int(r["menunggu"] or 0),
            dipanggil=int(r["dipanggil"] or 0),
            dilayani=int(r["dilayani"] or 0),
            selesai=int(r["selesai"] or 0),
            batal=int(r["batal"] or 0),
        )
        for r in rows
    ]

    return LaporanRekapitulasiResponse(
        tanggal_filter=tanggal,
        total_pendaftar=sum(s.total_pendaftar for s in per_sesi),
        menunggu=sum(s.menunggu for s in per_sesi),
        dipanggil=sum(s.dipanggil for s in per_sesi),
        dilayani=sum(s.dilayani for s in per_sesi),
        selesai=sum(s.selesai for s in per_sesi),
        batal=sum(s.batal for s in per_sesi),
        per_sesi=per_sesi,
    )
