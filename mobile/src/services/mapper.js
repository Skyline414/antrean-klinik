// Ubah data mentah dari backend jadi bentuk tetap untuk layar

const STATUS = {
  menunggu: "Menunggu",
  dipanggil: "Dipanggil",
  dilayani: "Dilayani",
  selesai: "Selesai",
  batal: "Batal",
};

// Huruf kunci dibuat kecil semua: Nomor_antrean == nomor_antrean
const lowerKeys = (obj) =>
  Object.fromEntries(
    Object.entries(obj ?? {}).map(([k, v]) => [k.toLowerCase(), v])
  );

// Buang pembungkus { data: ... } kalau ada
export const unwrap = (raw) =>
  raw && !Array.isArray(raw) && raw.data !== undefined ? raw.data : raw;

export const toList = (raw) => {
  const value = unwrap(raw);
  return Array.isArray(value) ? value : [];
};

const pad2 = (n) => String(n).padStart(2, "0");

// "2026-12-15" atau "Mon, 15 Dec 2026 00:00:00 GMT" -> "2026-12-15"
function toDate(value) {
  if (!value) return null;
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const date = new Date(text);
  return isNaN(date) ? null : date.toISOString().slice(0, 10);
}

// "08:00:00" atau "8:00:00" -> "08:00"
function toTime(value) {
  const match = String(value ?? "").match(/(\d{1,2}):(\d{2})/);
  return match ? pad2(match[1]) + ":" + match[2] : null;
}

// "2026-12-15 09:45:00" atau ISO -> "09:45" (jam HP)
function toClock(value) {
  if (!value) return null;
  const text = String(value).replace(/^(\d{4}-\d{2}-\d{2}) /, "$1T");
  const date = new Date(text);
  return isNaN(date) ? null : pad2(date.getHours()) + ":" + pad2(date.getMinutes());
}

const normalizeStatus = (value) =>
  STATUS[String(value ?? "").toLowerCase()] ?? String(value ?? "-");

const toNumber = (value) =>
  value == null || value === "" ? null : Number(value);

// { id, name, nik, phone, email }
export function mapPatient(raw) {
  const r = lowerKeys(unwrap(raw));
  return {
    id: r.id_pasien,
    name: r.nama_pasien,
    nik: r.nik,
    phone: r.no_hp,
    email: r.email,
  };
}

// { id, date, startTime, endTime, quota, remainingQuota, isOpen }
export function mapSession(raw) {
  const r = lowerKeys(raw);
  return {
    id: r.id_sesi,
    date: toDate(r.tanggal),
    startTime: toTime(r.jam_mulai),
    endTime: toTime(r.jam_selesai),
    quota: toNumber(r.kuota),
    remainingQuota: toNumber(r.sisa_kuota ?? r.kuota),
    isOpen: String(r.status_sesi ?? "").toLowerCase() === "buka",
  };
}

// { id, sessionId, number, code, status, nowServing, estimatedTime }
// code dan nowServing berbentuk teks dari backend, mis. "A-001"
// status: Menunggu | Dipanggil | Dilayani | Selesai | Batal
export function mapQueue(raw) {
  const r = lowerKeys(unwrap(raw));
  return {
    id: r.id_antrean,
    sessionId: r.id_sesi,
    number: toNumber(r.nomor_antrean),
    code: r.kode_antrean ?? null,
    status: normalizeStatus(r.status_antrean),
    nowServing: r.sedang_dilayani ?? null,
    estimatedTime: toClock(r.estimasi_panggil),
  };
}
