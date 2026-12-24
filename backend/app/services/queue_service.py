from datetime import datetime, timedelta
from typing import Any, Dict, Optional

from fastapi import HTTPException, status

from app.core.config import settings
from app.core.database import DBConnection


def format_kode_antrean(db: DBConnection, id_sesi: int, nomor_antrean: int) -> str:
    """Kode seperti A-001. Huruf = urutan sesi di tanggal itu (A, B, ...)."""
    row = db.fetchone(
        """SELECT COUNT(*) AS cnt FROM sesi_pelayanan s
           JOIN sesi_pelayanan x ON x.tanggal = s.tanggal
             AND (x.jam_mulai < s.jam_mulai
                  OR (x.jam_mulai = s.jam_mulai AND x.id_sesi < s.id_sesi))
           WHERE s.id_sesi = ?""",
        (id_sesi,),
    )
    huruf = chr(ord("A") + int(row["cnt"]))
    return f"{huruf}-{nomor_antrean:03d}"


def create_notification(
    db: DBConnection,
    id_antrean: int,
    isi_notifikasi: str,
    status_notifikasi: str = "Terkirim",
) -> int:
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    cur = db.execute(
        """INSERT INTO notifikasi (id_antrean, isi_notifikasi, waktu_kirim, status_notifikasi)
           VALUES (?, ?, ?, ?)""",
        (id_antrean, isi_notifikasi, now_str, status_notifikasi),
    )
    return cur.lastrowid


def get_session_live_snapshot(db: DBConnection, id_sesi: int) -> Dict[str, Any]:
    """Build real-time snapshot for a session (used by WebSocket broadcasts and status checks)."""
    sesi = db.fetchone("SELECT * FROM sesi_pelayanan WHERE id_sesi = ?", (id_sesi,))
    if not sesi:
        return {}

    active_row = db.fetchone(
        """SELECT a.id_antrean, a.nomor_antrean, a.status_antrean, p.nama_pasien
           FROM antrean a
           JOIN pasien p ON p.id_pasien = a.id_pasien
           WHERE a.id_sesi = ? AND a.status_antrean IN ('Dilayani', 'Dipanggil')
           ORDER BY CASE WHEN a.status_antrean = 'Dilayani' THEN 0 ELSE 1 END, a.nomor_antrean DESC
           LIMIT 1""",
        (id_sesi,),
    )

    counts = db.fetchone(
        """SELECT
             COUNT(CASE WHEN status_antrean != 'Batal' THEN 1 END) AS total_terdaftar,
             COUNT(CASE WHEN status_antrean = 'Menunggu' THEN 1 END) AS menunggu
           FROM antrean
           WHERE id_sesi = ?""",
        (id_sesi,),
    )

    total_terdaftar = int(counts["total_terdaftar"] or 0) if counts else 0
    sisa_kuota = max(0, int(sesi["kuota"]) - total_terdaftar)

    return {
        "event": "queue_update",
        "id_sesi": id_sesi,
        "status_sesi": sesi["status_sesi"],
        "kuota": int(sesi["kuota"]),
        "sisa_kuota": sisa_kuota,
        "total_terdaftar": total_terdaftar,
        "menunggu": int(counts["menunggu"] or 0) if counts else 0,
        "antrean_aktif": {
            "id_antrean": active_row["id_antrean"],
            "nomor_antrean": active_row["nomor_antrean"],
            "kode_antrean": format_kode_antrean(db, id_sesi, active_row["nomor_antrean"]),
            "status_antrean": active_row["status_antrean"],
            "nama_pasien": active_row["nama_pasien"],
        }
        if active_row
        else None,
        "updated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    }


def register_patient_queue(db: DBConnection, id_pasien: int, id_sesi: int) -> Dict[str, Any]:
    """Register a patient into a service session queue with quota and duplicate checks."""
    sesi = db.fetchone("SELECT * FROM sesi_pelayanan WHERE id_sesi = ?", (id_sesi,))
    if not sesi:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sesi pelayanan tidak ditemukan")

    if sesi["status_sesi"] != "buka":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Sesi pelayanan sudah ditutup")

    existing_active = db.fetchone(
        """SELECT id_antrean, nomor_antrean FROM antrean
           WHERE id_pasien = ? AND id_sesi = ?
             AND status_antrean IN ('Menunggu', 'Dipanggil', 'Dilayani')""",
        (id_pasien, id_sesi),
    )
    if existing_active:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Anda sudah terdaftar pada sesi ini dengan nomor {format_kode_antrean(db, id_sesi, existing_active['nomor_antrean'])}",
        )

    quota_row = db.fetchone(
        "SELECT COUNT(*) AS used FROM antrean WHERE id_sesi = ? AND status_antrean != 'Batal'",
        (id_sesi,),
    )
    used_quota = int(quota_row["used"]) if quota_row else 0
    if used_quota >= int(sesi["kuota"]):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Kuota sesi pelayanan sudah penuh")

    max_num_row = db.fetchone(
        "SELECT COALESCE(MAX(nomor_antrean), 0) AS max_num FROM antrean WHERE id_sesi = ?",
        (id_sesi,),
    )
    next_nomor = int(max_num_row["max_num"]) + 1 if max_num_row else 1

    # Calculate estimasi_panggil
    jam_mulai_str = str(sesi["jam_mulai"])
    if len(jam_mulai_str) == 5:
        jam_mulai_str += ":00"
    session_start = datetime.strptime(f"{sesi['tanggal']} {jam_mulai_str}", "%Y-%m-%d %H:%M:%S")
    now = datetime.now()
    base_time = max(now, session_start)
    waiting_ahead = db.fetchone(
        "SELECT COUNT(*) AS cnt FROM antrean WHERE id_sesi = ? AND status_antrean = 'Menunggu'",
        (id_sesi,),
    )
    ahead_count = int(waiting_ahead["cnt"]) if waiting_ahead else 0
    estimasi_dt = base_time + timedelta(minutes=ahead_count * settings.avg_service_minutes)

    now_str = now.strftime("%Y-%m-%d %H:%M:%S")
    estimasi_str = estimasi_dt.strftime("%Y-%m-%d %H:%M:%S")

    cur = db.execute(
        """INSERT INTO antrean
           (id_pasien, id_sesi, id_petugas, nomor_antrean, tanggal_daftar, estimasi_panggil, status_antrean)
           VALUES (?, ?, NULL, ?, ?, ?, 'Menunggu')""",
        (id_pasien, id_sesi, next_nomor, now_str, estimasi_str),
    )
    id_antrean = cur.lastrowid

    kode = format_kode_antrean(db, id_sesi, next_nomor)
    create_notification(
        db,
        id_antrean,
        f"Pendaftaran berhasil! Nomor antrean Anda {kode} untuk sesi {sesi['tanggal']} ({sesi['jam_mulai']} - {sesi['jam_selesai']}). Estimasi panggil: {estimasi_dt.strftime('%H:%M')} WIB.",
    )

    return {
        "id_antrean": id_antrean,
        "id_sesi": id_sesi,
        "nomor_antrean": next_nomor,
        "kode_antrean": kode,
        "tanggal_daftar": now_str,
        "estimasi_panggil": estimasi_str,
        "status_antrean": "Menunggu",
    }


def trigger_h3_notification_if_applicable(db: DBConnection, id_sesi: int, called_nomor: int) -> Optional[int]:
    """Trigger H-3 notification when a patient's queue is 3 numbers away from the called number."""
    target_nomor = called_nomor + 3
    upcoming = db.fetchone(
        """SELECT id_antrean, nomor_antrean FROM antrean
           WHERE id_sesi = ? AND nomor_antrean = ? AND status_antrean = 'Menunggu'""",
        (id_sesi, target_nomor),
    )
    if not upcoming:
        return None

    kode = format_kode_antrean(db, id_sesi, target_nomor)
    return create_notification(
        db,
        upcoming["id_antrean"],
        f"Pengingat H-3: Nomor antrean Anda ({kode}) tinggal 3 antrean lagi. Harap bersiap menuju area klinik.",
    )
