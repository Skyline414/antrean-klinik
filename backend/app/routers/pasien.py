from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.database import get_db
from app.core.security import require_pasien
from app.models.schemas import (
    AmbilAntreanRequest,
    AntreanPasienStatusResponse,
    NotifikasiResponse,
    PasienProfileResponse,
    SesiResponse,
)
from app.services.queue_service import (
    create_notification,
    format_kode_antrean,
    get_session_live_snapshot,
    register_patient_queue,
)
from app.services.ws_manager import ws_manager

router = APIRouter(prefix="/api", tags=["Pasien"])


@router.get("/pasien/profil", response_model=PasienProfileResponse)
def get_profil_pasien(user: dict = Depends(require_pasien)):
    id_pasien = int(user["sub"])
    with get_db() as db:
        pasien = db.fetchone(
            "SELECT id_pasien, nama_pasien, nik, no_hp, alamat, email FROM pasien WHERE id_pasien = ?",
            (id_pasien,),
        )
    if not pasien:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pasien tidak ditemukan")
    return pasien


@router.get("/sesi", response_model=List[SesiResponse])
def list_sesi_pelayanan(
    tanggal: Optional[str] = Query(None, description="Filter tanggal YYYY-MM-DD"),
    status_sesi: Optional[str] = Query(None, description="Filter status: buka atau tutup"),
):
    query = """
        SELECT
            s.id_sesi,
            s.tanggal,
            s.jam_mulai,
            s.jam_selesai,
            s.kuota,
            s.status_sesi,
            COUNT(CASE WHEN a.status_antrean != 'Batal' THEN 1 END) AS total_terdaftar
        FROM sesi_pelayanan s
        LEFT JOIN antrean a ON a.id_sesi = s.id_sesi
        WHERE 1=1
    """
    params = []
    if tanggal:
        query += " AND s.tanggal = ?"
        params.append(tanggal)
    if status_sesi:
        query += " AND s.status_sesi = ?"
        params.append(status_sesi)

    query += " GROUP BY s.id_sesi ORDER BY s.tanggal ASC, s.jam_mulai ASC"

    with get_db() as db:
        rows = db.fetchall(query, tuple(params))

    result = []
    for row in rows:
        total = int(row["total_terdaftar"] or 0)
        kuota = int(row["kuota"])
        result.append(
            SesiResponse(
                id_sesi=row["id_sesi"],
                tanggal=str(row["tanggal"]),
                jam_mulai=str(row["jam_mulai"]),
                jam_selesai=str(row["jam_selesai"]),
                kuota=kuota,
                sisa_kuota=max(0, kuota - total),
                total_terdaftar=total,
                status_sesi=row["status_sesi"],
            )
        )
    return result


@router.post("/antrean/ambil", status_code=status.HTTP_201_CREATED)
async def ambil_antrean(payload: AmbilAntreanRequest, user: dict = Depends(require_pasien)):
    id_pasien = int(user["sub"])
    with get_db() as db:
        created = register_patient_queue(db, id_pasien, payload.id_sesi)
        snapshot = get_session_live_snapshot(db, payload.id_sesi)

    await ws_manager.broadcast_session(payload.id_sesi, snapshot)
    return created


@router.get("/antrean/saya", response_model=List[AntreanPasienStatusResponse])
def get_antrean_aktif_saya(user: dict = Depends(require_pasien)):
    id_pasien = int(user["sub"])
    with get_db() as db:
        rows = db.fetchall(
            """SELECT a.*, s.tanggal AS tanggal_sesi, s.jam_mulai, s.jam_selesai
               FROM antrean a
               JOIN sesi_pelayanan s ON s.id_sesi = a.id_sesi
               WHERE a.id_pasien = ? AND a.status_antrean IN ('Menunggu', 'Dipanggil', 'Dilayani')
               ORDER BY a.tanggal_daftar DESC""",
            (id_pasien,),
        )
        results = []
        for row in rows:
            active_in_session = db.fetchone(
                """SELECT nomor_antrean FROM antrean
                   WHERE id_sesi = ? AND status_antrean IN ('Dilayani', 'Dipanggil')
                   ORDER BY CASE WHEN status_antrean = 'Dilayani' THEN 0 ELSE 1 END, nomor_antrean DESC
                   LIMIT 1""",
                (row["id_sesi"],),
            )
            ahead_row = db.fetchone(
                """SELECT COUNT(*) AS cnt FROM antrean
                   WHERE id_sesi = ? AND status_antrean = 'Menunggu' AND nomor_antrean < ?""",
                (row["id_sesi"], row["nomor_antrean"]),
            )
            results.append(
                AntreanPasienStatusResponse(
                    id_antrean=row["id_antrean"],
                    id_sesi=row["id_sesi"],
                    nomor_antrean=row["nomor_antrean"],
                    kode_antrean=format_kode_antrean(db, row["id_sesi"], row["nomor_antrean"]),
                    tanggal_daftar=str(row["tanggal_daftar"]),
                    estimasi_panggil=str(row["estimasi_panggil"]),
                    status_antrean=row["status_antrean"],
                    sedang_dilayani=format_kode_antrean(db, row["id_sesi"], active_in_session["nomor_antrean"])
                    if active_in_session
                    else None,
                    sisa_antrean_di_depan=int(ahead_row["cnt"]) if ahead_row else 0,
                    tanggal_sesi=str(row["tanggal_sesi"]),
                    jam_mulai=str(row["jam_mulai"]),
                    jam_selesai=str(row["jam_selesai"]),
                )
            )
    return results


@router.get("/antrean/riwayat", response_model=List[AntreanPasienStatusResponse])
def get_riwayat_antrean(user: dict = Depends(require_pasien)):
    id_pasien = int(user["sub"])
    with get_db() as db:
        rows = db.fetchall(
            """SELECT a.*, s.tanggal AS tanggal_sesi, s.jam_mulai, s.jam_selesai
               FROM antrean a
               JOIN sesi_pelayanan s ON s.id_sesi = a.id_sesi
               WHERE a.id_pasien = ?
               ORDER BY a.tanggal_daftar DESC""",
            (id_pasien,),
        )
        return [
            AntreanPasienStatusResponse(
                id_antrean=row["id_antrean"],
                id_sesi=row["id_sesi"],
                nomor_antrean=row["nomor_antrean"],
                kode_antrean=format_kode_antrean(db, row["id_sesi"], row["nomor_antrean"]),
                tanggal_daftar=str(row["tanggal_daftar"]),
                estimasi_panggil=str(row["estimasi_panggil"]),
                status_antrean=row["status_antrean"],
                sedang_dilayani=None,
                sisa_antrean_di_depan=0,
                tanggal_sesi=str(row["tanggal_sesi"]),
                jam_mulai=str(row["jam_mulai"]),
                jam_selesai=str(row["jam_selesai"]),
            )
            for row in rows
        ]


@router.post("/antrean/{id_antrean}/batal")
async def batalkan_antrean_pasien(id_antrean: int, user: dict = Depends(require_pasien)):
    id_pasien = int(user["sub"])
    with get_db() as db:
        antrean = db.fetchone(
            "SELECT * FROM antrean WHERE id_antrean = ? AND id_pasien = ?",
            (id_antrean, id_pasien),
        )
        if not antrean:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Antrean tidak ditemukan")
        if antrean["status_antrean"] != "Menunggu":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Hanya antrean berstatus Menunggu yang dapat dibatalkan",
            )

        db.execute("UPDATE antrean SET status_antrean = 'Batal' WHERE id_antrean = ?", (id_antrean,))
        create_notification(
            db,
            id_antrean,
            f"Antrean {format_kode_antrean(db, antrean['id_sesi'], antrean['nomor_antrean'])} telah dibatalkan oleh Anda.",
        )
        snapshot = get_session_live_snapshot(db, antrean["id_sesi"])

    await ws_manager.broadcast_session(antrean["id_sesi"], snapshot)
    return {"message": "Antrean berhasil dibatalkan", "id_antrean": id_antrean, "status_antrean": "Batal"}


@router.get("/notifikasi", response_model=List[NotifikasiResponse])
def list_notifikasi_pasien(user: dict = Depends(require_pasien)):
    id_pasien = int(user["sub"])
    with get_db() as db:
        rows = db.fetchall(
            """SELECT n.id_notifikasi, n.id_antrean, n.isi_notifikasi, n.waktu_kirim, n.status_notifikasi
               FROM notifikasi n
               JOIN antrean a ON a.id_antrean = n.id_antrean
               WHERE a.id_pasien = ?
               ORDER BY n.waktu_kirim DESC, n.id_notifikasi DESC""",
            (id_pasien,),
        )
    return [
        NotifikasiResponse(
            id_notifikasi=r["id_notifikasi"],
            id_antrean=r["id_antrean"],
            isi_notifikasi=r["isi_notifikasi"],
            waktu_kirim=str(r["waktu_kirim"]),
            status_notifikasi=r["status_notifikasi"],
        )
        for r in rows
    ]
