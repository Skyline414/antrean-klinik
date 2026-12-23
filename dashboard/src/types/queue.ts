export type AntreanStatus =
  | 'Menunggu'
  | 'Dipanggil'
  | 'Dilayani'
  | 'Selesai'
  | 'Batal';

export interface PetugasUser {
  id_petugas: number;
  nama_petugas: string;
  username: string;
  no_hp: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  role: 'pasien' | 'petugas';
  user: PetugasUser;
}

export interface SesiPelayanan {
  id_sesi: number;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  kuota: number;
  sisa_kuota: number;
  total_terdaftar: number;
  status_sesi: 'buka' | 'tutup';
}

export interface AntreanItem {
  id_antrean: number;
  id_pasien: number;
  nama_pasien: string;
  nik: string;
  no_hp: string;
  id_sesi: number;
  id_petugas: number | null;
  nama_petugas: string | null;
  nomor_antrean: number;
  kode_antrean: string;
  tanggal_daftar: string;
  estimasi_panggil: string;
  status_antrean: AntreanStatus;
}

export interface ActiveQueueSnapshot {
  id_antrean: number;
  nomor_antrean: number;
  kode_antrean: string;
  status_antrean: AntreanStatus;
  nama_pasien: string;
}

export interface SessionLiveSnapshot {
  event: string;
  id_sesi: number;
  status_sesi: 'buka' | 'tutup';
  kuota: number;
  sisa_kuota: number;
  total_terdaftar: number;
  menunggu: number;
  antrean_aktif: ActiveQueueSnapshot | null;
  updated_at: string;
}

export interface CallNextResponse {
  message: string;
  id_antrean: number;
  nomor_antrean: number;
  kode_antrean: string;
  nama_pasien: string;
  status_antrean: AntreanStatus;
}
