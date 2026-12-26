# Sistem Pendaftaran Antrean Klinik

Pasien mendaftar antrean lewat HP, petugas memanggil antrean lewat dashboard web.

## Fitur

**App pasien**

- Daftar akun dan login
- Melihat sesi pelayanan dan sisa kuota
- Mengambil antrean (satu antrean aktif per pasien)
- Memantau status antrean, nomor yang sedang dilayani, dan estimasi panggil

**Dashboard petugas**

- Login petugas
- Memanggil, melayani, menyelesaikan, dan membatalkan antrean
- Daftar antrean yang diperbarui otomatis

**Backend**

- REST API, WebSocket, dan notifikasi yang disimpan di database
- API kelola sesi dan rekap harian

## Screenshot

**App pasien**

| Beranda | Status antrean | Login | Daftar akun |
|---|---|---|---|
| <img src="./docs/screenshots/mobile1.png" width="240" alt="Beranda"> | <img src="./docs/screenshots/mobile2.png" width="240" alt="Status antrean"> | <img src="./docs/screenshots/mobile3.png" width="240" alt="Login"> | <img src="./docs/screenshots/mobile4.png" width="240" alt="Daftar akun"> |

**Dashboard petugas**

![Dashboard petugas](./docs/screenshots/dashboard1.png)

## Teknologi

| Bagian | Teknologi |
|---|---|
| App pasien | React Native, Expo, expo-router |
| Dashboard | React, TypeScript, Vite, Tailwind CSS |
| Backend | Python, FastAPI |
| Database | SQLite (uji lokal) atau MySQL |

## Struktur folder

```
backend/     API
dashboard/   web petugas
mobile/      app pasien
```

## Yang perlu dipasang

- Python 3.10 atau lebih baru
- Node.js 22 atau lebih baru
- Expo Go di HP, atau emulator Android

## Cara menjalankan

Jalankan berurutan, masing-masing di terminal sendiri.

### 1. Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Dokumentasi API: http://localhost:8000/docs

Secara default memakai SQLite, database dan data contoh dibuat otomatis.

### 2. Dashboard

```bash
cd dashboard
npm install
npm run dev
```

Buka http://localhost:3000. Backend harus jalan di port 8000.

### 3. App pasien

Buat file `mobile/.env.local`:

```
EXPO_PUBLIC_API_URL=http://192.168.1.10:8000/api
```

Ganti `192.168.1.10` dengan IP komputer yang menjalankan backend. Untuk emulator Android pakai `10.0.2.2`.

```bash
cd mobile
npm install
npx expo start -c
```

Kalau `EXPO_PUBLIC_API_URL` kosong, app memakai data palsu.

HP dan komputer harus satu jaringan, dan port 8000 diizinkan di firewall.

## Akun contoh

| Peran | Login | Password |
|---|---|---|
| Petugas | `admin` | `admin123` |
| Pasien | `budi@example.com` | `pasien123` |

## Kode antrean

Huruf menandakan urutan sesi di hari itu, angka menandakan urutan pendaftaran. Contoh: `B-002` adalah pendaftar kedua di sesi kedua.

## Memakai MySQL

1. Jalankan `backend/database/schema.sql` di MySQL.
2. Set environment variable `DB_BACKEND=mysql`, `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, dan `MYSQL_DATABASE` sebelum menjalankan backend. File `.env` tidak dibaca otomatis.

## Tes backend

```bash
cd backend
python -m unittest discover -s tests -v
```

## Build APK (Windows)

Butuh Android Studio di lokasi bawaan dan NDK 27.2.12479018.

```bash
cd mobile
npm install
npm run build
```

Hasilnya di `mobile/dist/app-release.apk`. Alamat API ikut tertanam saat build.

## Keterbatasan

- Notifikasi belum ditampilkan di app pasien.
- Tambah dan tutup sesi serta rekap harian belum ada di dashboard, pakai `/docs`.
- Sesi contoh hanya dibuat saat database masih kosong.
- Aturan satu antrean aktif hanya dijaga di app. Server membatasi satu antrean per sesi.
