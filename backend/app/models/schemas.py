from typing import List, Literal, Optional
from pydantic import BaseModel, Field


# ============================================================
# Auth & User Schemas
# ============================================================

class PasienRegisterRequest(BaseModel):
    nama_pasien: str = Field(..., min_length=2, max_length=100)
    nik: str = Field(..., min_length=16, max_length=16, pattern=r"^\d{16}$")
    no_hp: str = Field(..., min_length=8, max_length=15)
    alamat: str = Field(..., min_length=3)
    email: str = Field(..., min_length=5, max_length=100)
    password: str = Field(..., min_length=6, max_length=128)


class PasienLoginRequest(BaseModel):
    email: str
    password: str


class PetugasRegisterRequest(BaseModel):
    nama_petugas: str = Field(..., min_length=2, max_length=100)
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=6, max_length=128)
    no_hp: str = Field(..., min_length=8, max_length=15)


class PetugasLoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: Literal["pasien", "petugas"]
    user: dict


class PasienProfileResponse(BaseModel):
    id_pasien: int
    nama_pasien: str
    nik: str
    no_hp: str
    alamat: str
    email: str


# ============================================================
# Sesi Pelayanan Schemas
# ============================================================

class SesiCreateRequest(BaseModel):
    tanggal: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$", description="YYYY-MM-DD")
    jam_mulai: str = Field(..., pattern=r"^\d{2}:\d{2}(:\d{2})?$", description="HH:MM or HH:MM:SS")
    jam_selesai: str = Field(..., pattern=r"^\d{2}:\d{2}(:\d{2})?$", description="HH:MM or HH:MM:SS")
    kuota: int = Field(..., gt=0, le=500)
    status_sesi: Literal["buka", "tutup"] = "buka"


class SesiStatusUpdateRequest(BaseModel):
    status_sesi: Literal["buka", "tutup"]


class SesiResponse(BaseModel):
    id_sesi: int
    tanggal: str
    jam_mulai: str
    jam_selesai: str
    kuota: int
    sisa_kuota: int
    total_terdaftar: int
    status_sesi: Literal["buka", "tutup"]


# ============================================================
# Antrean Schemas
# ============================================================

class AmbilAntreanRequest(BaseModel):
    id_sesi: int


class AntreanPasienStatusResponse(BaseModel):
    id_antrean: int
    id_sesi: int
    nomor_antrean: int
    kode_antrean: str
    tanggal_daftar: str
    estimasi_panggil: str
    status_antrean: Literal["Menunggu", "Dipanggil", "Dilayani", "Selesai", "Batal"]
    sedang_dilayani: Optional[str] = None
    sisa_antrean_di_depan: int
    tanggal_sesi: str
    jam_mulai: str
    jam_selesai: str


class AntreanPetugasItemResponse(BaseModel):
    id_antrean: int
    id_pasien: int
    nama_pasien: str
    nik: str
    no_hp: str
    id_sesi: int
    id_petugas: Optional[int] = None
    nama_petugas: Optional[str] = None
    nomor_antrean: int
    kode_antrean: str
    tanggal_daftar: str
    estimasi_panggil: str
    status_antrean: Literal["Menunggu", "Dipanggil", "Dilayani", "Selesai", "Batal"]


# ============================================================
# Notifikasi Schemas
# ============================================================

class NotifikasiResponse(BaseModel):
    id_notifikasi: int
    id_antrean: int
    isi_notifikasi: str
    waktu_kirim: str
    status_notifikasi: Literal["Terkirim", "Belum Terkirim"]


# ============================================================
# Laporan Rekapitulasi Schemas
# ============================================================

class LaporanSesiSummary(BaseModel):
    id_sesi: int
    tanggal: str
    jam_mulai: str
    jam_selesai: str
    kuota: int
    total_pendaftar: int
    menunggu: int
    dipanggil: int
    dilayani: int
    selesai: int
    batal: int


class LaporanRekapitulasiResponse(BaseModel):
    tanggal_filter: Optional[str] = None
    total_pendaftar: int
    menunggu: int
    dipanggil: int
    dilayani: int
    selesai: int
    batal: int
    per_sesi: List[LaporanSesiSummary]
