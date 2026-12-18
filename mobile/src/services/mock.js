// Backend palsu (development)

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const code = (n) => "A-" + String(n).padStart(3, "0");

const sessions = [
  {
    id_sesi: 1,
    tanggal: "2026-12-15",
    jam_mulai: "08:00:00",
    jam_selesai: "12:00:00",
    kuota: 30,
    sisa_kuota: 12,
    total_terdaftar: 18,
    status_sesi: "buka",
  },
  {
    id_sesi: 2,
    tanggal: "2026-12-15",
    jam_mulai: "13:00:00",
    jam_selesai: "16:00:00",
    kuota: 20,
    sisa_kuota: 0,
    total_terdaftar: 20,
    status_sesi: "tutup",
  },
];

let queue = null;
let serving = 3;

const current = () => ({
  ...queue,
  sedang_dilayani: code(serving),
  sisa_antrean_di_depan: Math.max(0, queue.nomor_antrean - serving - 1),
});

export async function mockRequest(path, { method = "GET", body } = {}) {
  await wait(300);

  if (path === "/auth/pasien/login") {
    return {
      access_token: "token-palsu",
      token_type: "bearer",
      role: "pasien",
      user: {
        id_pasien: 1,
        nama_pasien: "Budi Santoso",
        nik: "5171000000000001",
        no_hp: "081234567890",
        email: body?.email ?? "budi@mail.com",
      },
    };
  }

  if (path === "/auth/pasien/register") {
    if (body?.email === "budi@example.com") {
      throw new Error("Email atau NIK sudah terdaftar");
    }
    return {
      access_token: "token-palsu",
      token_type: "bearer",
      role: "pasien",
      user: {
        id_pasien: 2,
        nama_pasien: body?.nama_pasien,
        nik: body?.nik,
        no_hp: body?.no_hp,
        email: body?.email,
      },
    };
  }

  if (path === "/sesi") return sessions;

  if (path === "/antrean/ambil" && method === "POST") {
    serving = 3;
    queue = {
      id_antrean: 1,
      id_sesi: body?.id_sesi ?? 1,
      nomor_antrean: 7,
      kode_antrean: code(7),
      tanggal_daftar: "2026-12-15 07:30:00",
      estimasi_panggil: "2026-12-15 09:45:00",
      status_antrean: "Menunggu",
    };
    return current();
  }

  if (path === "/antrean/saya") {
    if (!queue) return [];
    // tiap dicek, nomor yang dilayani maju satu
    serving = Math.min(serving + 1, queue.nomor_antrean);
    queue.status_antrean =
      serving === queue.nomor_antrean ? "Dipanggil" : "Menunggu";
    return [current()];
  }

  if (path === "/antrean/riwayat") return queue ? [current()] : [];

  throw new Error("Mock: rute tidak dikenal " + method + " " + path);
}
