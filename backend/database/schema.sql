-- ============================================================
-- Sistem Pendaftaran Antrean Klinik - Database Schema (MySQL)
-- Berdasarkan Rancangan Database (Tabel 3.1 - 3.5 & ERD)
-- ============================================================

CREATE DATABASE IF NOT EXISTS klinik_antrean
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE klinik_antrean;

-- Tabel 3.1: Pasien
CREATE TABLE IF NOT EXISTS pasien (
    id_pasien INT AUTO_INCREMENT PRIMARY KEY,
    nama_pasien VARCHAR(100) NOT NULL,
    nik VARCHAR(16) NOT NULL UNIQUE,
    no_hp VARCHAR(15) NOT NULL,
    alamat TEXT NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

-- Tabel 3.2: Petugas
CREATE TABLE IF NOT EXISTS petugas (
    id_petugas INT AUTO_INCREMENT PRIMARY KEY,
    nama_petugas VARCHAR(100) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    no_hp VARCHAR(15) NOT NULL
) ENGINE=InnoDB;

-- Tabel 3.3: Sesi Pelayanan
CREATE TABLE IF NOT EXISTS sesi_pelayanan (
    id_sesi INT AUTO_INCREMENT PRIMARY KEY,
    tanggal DATE NOT NULL,
    jam_mulai TIME NOT NULL,
    jam_selesai TIME NOT NULL,
    kuota INT NOT NULL,
    status_sesi ENUM('buka', 'tutup') NOT NULL DEFAULT 'buka'
) ENGINE=InnoDB;

-- Tabel 3.4: Antrean
CREATE TABLE IF NOT EXISTS antrean (
    id_antrean INT AUTO_INCREMENT PRIMARY KEY,
    id_pasien INT NOT NULL,
    id_sesi INT NOT NULL,
    id_petugas INT NULL,
    nomor_antrean INT NOT NULL,
    tanggal_daftar DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estimasi_panggil DATETIME NOT NULL,
    status_antrean ENUM('Menunggu', 'Dipanggil', 'Dilayani', 'Selesai', 'Batal') NOT NULL DEFAULT 'Menunggu',
    CONSTRAINT fk_antrean_pasien FOREIGN KEY (id_pasien) REFERENCES pasien(id_pasien) ON DELETE CASCADE,
    CONSTRAINT fk_antrean_sesi FOREIGN KEY (id_sesi) REFERENCES sesi_pelayanan(id_sesi) ON DELETE CASCADE,
    CONSTRAINT fk_antrean_petugas FOREIGN KEY (id_petugas) REFERENCES petugas(id_petugas) ON DELETE SET NULL,
    UNIQUE KEY uq_sesi_nomor (id_sesi, nomor_antrean)
) ENGINE=InnoDB;

-- Tabel 3.5: Notifikasi
CREATE TABLE IF NOT EXISTS notifikasi (
    id_notifikasi INT AUTO_INCREMENT PRIMARY KEY,
    id_antrean INT NOT NULL,
    isi_notifikasi TEXT NOT NULL,
    waktu_kirim DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status_notifikasi ENUM('Terkirim', 'Belum Terkirim') NOT NULL DEFAULT 'Belum Terkirim',
    CONSTRAINT fk_notifikasi_antrean FOREIGN KEY (id_antrean) REFERENCES antrean(id_antrean) ON DELETE CASCADE
) ENGINE=InnoDB;
