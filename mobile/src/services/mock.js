// Backend palsu (development)

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const sessions = [
  {
    Id_sesi: 1,
    Tanggal: "2026-12-15",
    Jam_mulai: "08:00:00",
    Jam_selesai: "12:00:00",
    Kuota: 30,
    Sisa_kuota: 12,
    Status_sesi: "buka",
  },
  {
    Id_sesi: 2,
    Tanggal: "2026-12-15",
    Jam_mulai: "13:00:00",
    Jam_selesai: "16:00:00",
    Kuota: 20,
    Sisa_kuota: 0,
    Status_sesi: "tutup",
  },
];

let queue = null;
let serving = 3;

const current = () => ({ ...queue, Nomor_dilayani: serving });

export async function mockRequest(path, { method = "GET", body } = {}) {
  await wait(300);

  if (path === "/auth/login") {
    return {
      token: "token-palsu",
      pasien: {
        Id_pasien: 1,
        Nama_pasien: "Budi Santoso",
        Nik: "5171000000000001",
        No_hp: "081234567890",
        Email: body?.email ?? "budi@mail.com",
      },
    };
  }

  if (path === "/sesi") return sessions;

  if (path === "/antrean" && method === "POST") {
    serving = 3;
    queue = {
      Id_antrean: 1,
      Id_pasien: 1,
      Id_sesi: body?.id_sesi ?? 1,
      Nomor_antrean: 7,
      Tanggal_daftar: "2026-12-15 07:30:00",
      Estimasi_panggil: "2026-12-15 09:45:00",
      Status_antrean: "menunggu",
    };
    return current();
  }

  const match = path.match(/^\/antrean\/(\d+)$/);
  if (match) {
    if (!queue) throw new Error("Antrean tidak ditemukan");
    // tiap dicek, nomor yang dilayani maju satu
    serving = Math.min(serving + 1, queue.Nomor_antrean);
    queue.Status_antrean =
      serving === queue.Nomor_antrean ? "dipanggil" : "menunggu";
    return current();
  }

  throw new Error("Mock: rute tidak dikenal " + method + " " + path);
}
