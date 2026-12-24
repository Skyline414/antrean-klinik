import * as SecureStore from "expo-secure-store";
import { mockRequest } from "./mock";
import { toList, unwrap, mapQueue, mapPatient, mapSession } from "./mapper";

// Isi di file .env.local, contoh: EXPO_PUBLIC_API_URL=http://192.168.1.10:8000/api
// Harus diakhiri /api. Kalau kosong, app pakai data palsu (mock.js).
const BASE_URL = process.env.EXPO_PUBLIC_API_URL;
const USE_MOCK = !BASE_URL;
const TOKEN_KEY = "token";
const PATIENT_KEY = "patient";
const TIMEOUT_MS = 10000;

if (USE_MOCK) {
  console.warn("API: EXPO_PUBLIC_API_URL kosong, pakai data palsu");
}

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status; // 0 = tidak sampai ke server
  }
}

let token = null;
let patient = null;
let onUnauthorized = null;

// Dipanggil sekali kalau server menolak token (kedaluwarsa)
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

function errorMessage(data) {
  const message = data?.detail ?? data?.message ?? data?.error;
  // FastAPI mengirim daftar kesalahan kalau isian tidak lolos pemeriksaan
  if (Array.isArray(message)) return "Data yang dikirim tidak valid";
  return typeof message === "string" ? message : null;
}

// Fetcher dasar. Hasilnya data mentah dari backend.
async function request(path, { method = "GET", body } = {}) {
  if (USE_MOCK) return mockRequest(path, { method, body });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res;
  try {
    res = await fetch(BASE_URL + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (e) {
    throw new ApiError(
      e.name === "AbortError"
        ? "Server tidak merespons"
        : "Tidak bisa terhubung ke server"
    );
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {}

  if (res.status === 401 && token) {
    // token sudah tidak berlaku, minta app kembali ke login
    onUnauthorized?.();
    throw new ApiError("Sesi habis, silakan masuk lagi", 401);
  }

  if (!res.ok) {
    throw new ApiError(
      errorMessage(data) ?? "Terjadi kesalahan (" + res.status + ")",
      res.status
    );
  }
  return data;
}

// ---- token ----

async function saveToken(value) {
  token = value;
  await SecureStore.setItemAsync(TOKEN_KEY, value);
}

async function savePatient(value) {
  patient = value;
  await SecureStore.setItemAsync(PATIENT_KEY, JSON.stringify(value));
}

// Data pasien dari login, untuk profil di beranda
export const getPatient = () => patient;

// Panggil sekali saat app dibuka. Hasilnya token atau null.
export async function restoreToken() {
  token = await SecureStore.getItemAsync(TOKEN_KEY);
  try {
    patient = JSON.parse(
      (await SecureStore.getItemAsync(PATIENT_KEY)) ?? "null"
    );
  } catch {
    patient = null;
  }
  return token;
}

export async function logout() {
  token = null;
  patient = null;
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(PATIENT_KEY);
}

// ---- fungsi untuk layar (hasilnya sudah bentuk tetap) ----

// Simpan token dan data pasien dari respons login atau daftar
async function startSession(raw) {
  const data = unwrap(raw) ?? {};
  const newToken = data.token ?? data.access_token;
  if (!newToken) throw new ApiError("Respons tidak berisi token");
  const newPatient = mapPatient(data.pasien ?? data.user);
  await saveToken(newToken);
  await savePatient(newPatient);
  return { token: newToken, patient: newPatient };
}

// -> { token, patient }
export async function login(email, password) {
  return startSession(
    await request("/auth/pasien/login", {
      method: "POST",
      body: { email, password },
    })
  );
}

// form: { name, nik, phone, address, email, password }
// -> { token, patient } (langsung masuk setelah daftar)
export async function register(form) {
  return startSession(
    await request("/auth/pasien/register", {
      method: "POST",
      body: {
        nama_pasien: form.name,
        nik: form.nik,
        no_hp: form.phone,
        alamat: form.address,
        email: form.email,
        password: form.password,
      },
    })
  );
}

// -> [session]
export async function getSessions() {
  return toList(await request("/sesi")).map(mapSession);
}

// -> queue
export async function takeQueue(sessionId) {
  return mapQueue(
    await request("/antrean/ambil", {
      method: "POST",
      body: { id_sesi: sessionId },
    })
  );
}

// -> [queue] yang masih Menunggu, Dipanggil, atau Dilayani
export async function getActiveQueues() {
  return toList(await request("/antrean/saya")).map(mapQueue);
}

// -> queue
// Backend tidak punya GET /antrean/{id}. Cari di daftar antrean aktif,
// lalu di riwayat (Selesai dan Batal tidak ada di daftar aktif).
export async function getQueueStatus(queueId) {
  const find = (list) =>
    toList(list)
      .map(mapQueue)
      .find((queue) => String(queue.id) === String(queueId));

  const active = find(await request("/antrean/saya"));
  if (active) return active;

  const old = find(await request("/antrean/riwayat"));
  if (old) return old;

  throw new ApiError("Antrean tidak ditemukan", 404);
}
