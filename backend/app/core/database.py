import sqlite3
from contextlib import contextmanager
from datetime import date
from typing import Any, Dict, Generator, List, Optional, Tuple

from app.core.config import settings
from app.core.security import hash_password


class DBConnection:
    """Thin wrapper normalizing SQLite (?) and MySQL (%s) cursor operations."""

    def __init__(self, conn: Any, backend: str):
        self.conn = conn
        self.backend = backend

    def _adapt_query(self, query: str) -> str:
        if self.backend == "mysql":
            return query.replace("?", "%s")
        return query

    def execute(self, query: str, params: Tuple[Any, ...] = ()) -> Any:
        adapted = self._adapt_query(query)
        if self.backend == "mysql":
            cur = self.conn.cursor()
            cur.execute(adapted, params)
            return cur
        return self.conn.execute(adapted, params)

    def fetchone(self, query: str, params: Tuple[Any, ...] = ()) -> Optional[Dict[str, Any]]:
        cur = self.execute(query, params)
        row = cur.fetchone()
        if row is None:
            return None
        return dict(row)

    def fetchall(self, query: str, params: Tuple[Any, ...] = ()) -> List[Dict[str, Any]]:
        cur = self.execute(query, params)
        rows = cur.fetchall()
        return [dict(r) for r in rows]

    def commit(self) -> None:
        self.conn.commit()

    def rollback(self) -> None:
        self.conn.rollback()


@contextmanager
def get_db() -> Generator[DBConnection, None, None]:
    if settings.db_backend == "mysql":
        import pymysql
        import pymysql.cursors

        raw_conn = pymysql.connect(
            host=settings.mysql_host,
            port=settings.mysql_port,
            user=settings.mysql_user,
            password=settings.mysql_password,
            database=settings.mysql_database,
            cursorclass=pymysql.cursors.DictCursor,
            autocommit=False,
        )
        db = DBConnection(raw_conn, "mysql")
        try:
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            raw_conn.close()
    else:
        raw_conn = sqlite3.connect(settings.sqlite_path, check_same_thread=False)
        raw_conn.row_factory = sqlite3.Row
        raw_conn.execute("PRAGMA foreign_keys = ON")
        db = DBConnection(raw_conn, "sqlite")
        try:
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            raw_conn.close()


SQLITE_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS pasien (
    id_pasien INTEGER PRIMARY KEY AUTOINCREMENT,
    nama_pasien VARCHAR(100) NOT NULL,
    nik VARCHAR(16) NOT NULL UNIQUE,
    no_hp VARCHAR(15) NOT NULL,
    alamat TEXT NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS petugas (
    id_petugas INTEGER PRIMARY KEY AUTOINCREMENT,
    nama_petugas VARCHAR(100) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    no_hp VARCHAR(15) NOT NULL
);

CREATE TABLE IF NOT EXISTS sesi_pelayanan (
    id_sesi INTEGER PRIMARY KEY AUTOINCREMENT,
    tanggal DATE NOT NULL,
    jam_mulai TIME NOT NULL,
    jam_selesai TIME NOT NULL,
    kuota INTEGER NOT NULL,
    status_sesi TEXT NOT NULL DEFAULT 'buka' CHECK (status_sesi IN ('buka', 'tutup'))
);

CREATE TABLE IF NOT EXISTS antrean (
    id_antrean INTEGER PRIMARY KEY AUTOINCREMENT,
    id_pasien INTEGER NOT NULL,
    id_sesi INTEGER NOT NULL,
    id_petugas INTEGER NULL,
    nomor_antrean INTEGER NOT NULL,
    tanggal_daftar DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estimasi_panggil DATETIME NOT NULL,
    status_antrean TEXT NOT NULL DEFAULT 'Menunggu'
        CHECK (status_antrean IN ('Menunggu', 'Dipanggil', 'Dilayani', 'Selesai', 'Batal')),
    FOREIGN KEY (id_pasien) REFERENCES pasien(id_pasien) ON DELETE CASCADE,
    FOREIGN KEY (id_sesi) REFERENCES sesi_pelayanan(id_sesi) ON DELETE CASCADE,
    FOREIGN KEY (id_petugas) REFERENCES petugas(id_petugas) ON DELETE SET NULL,
    UNIQUE (id_sesi, nomor_antrean)
);

CREATE TABLE IF NOT EXISTS notifikasi (
    id_notifikasi INTEGER PRIMARY KEY AUTOINCREMENT,
    id_antrean INTEGER NOT NULL,
    isi_notifikasi TEXT NOT NULL,
    waktu_kirim DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status_notifikasi TEXT NOT NULL DEFAULT 'Belum Terkirim'
        CHECK (status_notifikasi IN ('Terkirim', 'Belum Terkirim')),
    FOREIGN KEY (id_antrean) REFERENCES antrean(id_antrean) ON DELETE CASCADE
);
"""


def init_db(seed: bool = True) -> None:
    """Initialize SQLite schema (for MySQL, run database/schema.sql) and optional seed data."""
    with get_db() as db:
        if db.backend == "sqlite":
            db.conn.executescript(SQLITE_SCHEMA_SQL)

        if not seed:
            return

        existing_petugas = db.fetchone("SELECT id_petugas FROM petugas LIMIT 1")
        if not existing_petugas:
            db.execute(
                "INSERT INTO petugas (nama_petugas, username, password, no_hp) VALUES (?, ?, ?, ?)",
                ("Siti Aminah", "admin", hash_password("admin123"), "081234567890"),
            )

        existing_pasien = db.fetchone("SELECT id_pasien FROM pasien LIMIT 1")
        if not existing_pasien:
            db.execute(
                """INSERT INTO pasien (nama_pasien, nik, no_hp, alamat, email, password)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                (
                    "Budi Santoso",
                    "5171010101900001",
                    "081298765432",
                    "Jl. Gatot Subroto No. 10, Denpasar",
                    "budi@example.com",
                    hash_password("pasien123"),
                ),
            )

        existing_sesi = db.fetchone("SELECT id_sesi FROM sesi_pelayanan LIMIT 1")
        if not existing_sesi:
            today_str = date.today().isoformat()
            db.execute(
                """INSERT INTO sesi_pelayanan (tanggal, jam_mulai, jam_selesai, kuota, status_sesi)
                   VALUES (?, ?, ?, ?, ?)""",
                (today_str, "08:00:00", "12:00:00", 20, "buka"),
            )
            db.execute(
                """INSERT INTO sesi_pelayanan (tanggal, jam_mulai, jam_selesai, kuota, status_sesi)
                   VALUES (?, ?, ?, ?, ?)""",
                (today_str, "13:00:00", "17:00:00", 15, "buka"),
            )
