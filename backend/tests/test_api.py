import os
import tempfile
import unittest

# Use an isolated temporary SQLite database for tests
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["SQLITE_PATH"] = _tmp_db.name
os.environ["DB_BACKEND"] = "sqlite"

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402


class TestKlinikAntreanBackend(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client_cm = TestClient(app)
        cls.client = cls.client_cm.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client_cm.__exit__(None, None, None)
        if os.path.exists(_tmp_db.name):
            os.remove(_tmp_db.name)

    def test_full_clinic_queue_lifecycle(self):
        # 1. Health check
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "ok")

        # 2. Petugas login (seeded admin)
        res = self.client.post(
            "/api/auth/petugas/login",
            json={"username": "admin", "password": "admin123"},
        )
        self.assertEqual(res.status_code, 200)
        petugas_token = res.json()["access_token"]
        petugas_headers = {"Authorization": f"Bearer {petugas_token}"}

        # 3. Petugas creates a new session with quota 5
        res = self.client.post(
            "/api/petugas/sesi",
            json={
                "tanggal": "2026-12-12",
                "jam_mulai": "08:00",
                "jam_selesai": "12:00",
                "kuota": 5,
                "status_sesi": "buka",
            },
            headers=petugas_headers,
        )
        self.assertEqual(res.status_code, 201)
        id_sesi = res.json()["id_sesi"]
        self.assertEqual(res.json()["sisa_kuota"], 5)

        # 4. Register 4 patients and have each take a queue number (to trigger H-3)
        patient_tokens = []
        antrean_ids = []
        for idx in range(1, 5):
            reg = self.client.post(
                "/api/auth/pasien/register",
                json={
                    "nama_pasien": f"Pasien Uji {idx}",
                    "nik": f"517101010190001{idx}",
                    "no_hp": f"08123456780{idx}",
                    "alamat": "Tabanan, Bali",
                    "email": f"pasien{idx}@example.com",
                    "password": "password123",
                },
            )
            self.assertEqual(reg.status_code, 201)
            tok = reg.json()["access_token"]
            patient_tokens.append(tok)

            ambil = self.client.post(
                "/api/antrean/ambil",
                json={"id_sesi": id_sesi},
                headers={"Authorization": f"Bearer {tok}"},
            )
            self.assertEqual(ambil.status_code, 201)
            data = ambil.json()
            self.assertEqual(data["nomor_antrean"], idx)
            self.assertEqual(data["kode_antrean"], f"A-00{idx}")
            self.assertEqual(data["status_antrean"], "Menunggu")
            antrean_ids.append(data["id_antrean"])

        # Duplicate queue check for patient 1 in same session
        dup = self.client.post(
            "/api/antrean/ambil",
            json={"id_sesi": id_sesi},
            headers={"Authorization": f"Bearer {patient_tokens[0]}"},
        )
        self.assertEqual(dup.status_code, 409)

        # 5. WebSocket real-time check + staff calling queue #1 (triggers H-3 for queue #4)
        with self.client.websocket_connect(f"/ws/antrean/{id_sesi}") as ws:
            initial_msg = ws.receive_json()
            self.assertEqual(initial_msg["id_sesi"], id_sesi)
            self.assertEqual(initial_msg["sisa_kuota"], 1)

            call_res = self.client.post(
                f"/api/petugas/sesi/{id_sesi}/panggil-selanjutnya",
                headers=petugas_headers,
            )
            self.assertEqual(call_res.status_code, 200)
            self.assertEqual(call_res.json()["kode_antrean"], "A-001")

            ws_update = ws.receive_json()
            self.assertEqual(ws_update["antrean_aktif"]["kode_antrean"], "A-001")
            self.assertEqual(ws_update["antrean_aktif"]["status_antrean"], "Dipanggil")

        # Verify patient 4 received H-3 notification!
        notif_p4 = self.client.get(
            "/api/notifikasi",
            headers={"Authorization": f"Bearer {patient_tokens[3]}"},
        )
        self.assertEqual(notif_p4.status_code, 200)
        messages_p4 = [n["isi_notifikasi"] for n in notif_p4.json()]
        self.assertTrue(any("H-3" in m for m in messages_p4), f"Expected H-3 notification, got {messages_p4}")

        # 6. Staff starts & completes service for queue #1
        res = self.client.post(
            f"/api/petugas/antrean/{antrean_ids[0]}/mulai-pelayanan",
            headers=petugas_headers,
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status_antrean"], "Dilayani")

        res = self.client.post(
            f"/api/petugas/antrean/{antrean_ids[0]}/selesai",
            headers=petugas_headers,
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status_antrean"], "Selesai")

        # 7. Patient 3 cancels their own Menunggu queue
        res = self.client.post(
            f"/api/antrean/{antrean_ids[2]}/batal",
            headers={"Authorization": f"Bearer {patient_tokens[2]}"},
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status_antrean"], "Batal")

        # 8. Daily recapitulation report
        rep = self.client.get("/api/petugas/laporan?tanggal=2026-12-12", headers=petugas_headers)
        self.assertEqual(rep.status_code, 200)
        rep_json = rep.json()
        self.assertEqual(rep_json["total_pendaftar"], 4)
        self.assertEqual(rep_json["selesai"], 1)
        self.assertEqual(rep_json["batal"], 1)
        self.assertEqual(rep_json["menunggu"], 2)


if __name__ == "__main__":
    unittest.main()
