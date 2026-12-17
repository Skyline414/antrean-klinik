# Sistem Pendaftaran Antrean Klinik — Back-End API

RESTful API & Real-Time WebSocket back-end built with **FastAPI** based on the *Laporan Rancangan Proyek: Sistem Pendaftaran Antrean Klinik* specification.

## Features
- **Authentication & Role Separation**: JWT authentication with PBKDF2-SHA256 password hashing for both **Pasien** (Mobile/Web) and **Petugas** (Web Dashboard).
- **Database Schema (5 Core Tables)**: Exact implementation of `pasien`, `petugas`, `sesi_pelayanan`, `antrean`, and `notifikasi` (supports SQLite out-of-the-box for instant local testing, and MySQL via `database/schema.sql` + `pymysql` for production).
- **Online Queue Registration (`Ambil Antrean`)**: Validates session status (`buka`/`tutup`), remaining quota (`sisa_kuota`), prevents duplicate active queues per session, assigns sequential `nomor_antrean`, and calculates `estimasi_panggil`.
- **Staff Queue Control (`Dashboard Kendali Antrean`)**: Call next queue (`Panggil Selanjutnya`), re-call (`Panggil Ulang`), start service (`Mulai Pelayanan`), complete (`Selesai`), cancel (`Batal`), and manage service sessions.
- **Multi-Layered Notifications (`notifikasi`)**: Automatic notification records on registration, **H-3** (3 queues ahead of currently called number), and when called/re-called.
- **Real-Time Updates**: WebSocket endpoint (`/ws/antrean/{id_sesi}`) broadcasting live queue transitions to patient devices and staff dashboards.
- **Daily Recapitulation Report**: Structured daily registration & status summary endpoint (`/api/petugas/laporan`).

## Quick Start

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Open interactive Swagger API docs at: `http://localhost:8000/docs`

### Default Seeded Accounts (for immediate testing)
- **Petugas**: username `admin` / password `admin123`
- **Pasien**: email `budi@example.com` / password `pasien123`

## Running Tests

```bash
python3 -m unittest discover -s tests -v
```
