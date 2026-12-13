import { AlertCircle, LogIn } from 'lucide-react';

interface LoginScreenProps {
  onLogin: () => void;
  isSigningIn: boolean;
  errorMessage: string | null;
}

export function LoginScreen({
  onLogin,
  isSigningIn,
  errorMessage,
}: LoginScreenProps) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Antrian Klinik
          </span>
          <span className="text-sm text-slate-500 whitespace-nowrap shrink-0">
            Portal Petugas Loket
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-4">
              <p className="text-sm font-medium text-teal-700">
                Sistem Pemanggilan Pasien
              </p>
              <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-slate-900 text-balance leading-tight">
                Dashboard Petugas untuk Mengelola Panggilan Antrian Klinik
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Masuk ke ruang loket untuk memanggil nomor antrian aktif,
                memperbarui status panggilan langsung ke server, dan memantau
                urutan pasien berikutnya.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Panel Nomor Besar
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Nomor aktif tampil jelas agar petugas mudah mengonfirmasi
                  pasien.
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Sinkron ke Server
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Setiap panggilan tersimpan aman secara real-time di database.
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Daftar Berikutnya
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Pantau antrian menunggu beserta unit poli tujuan di bawahnya.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
              <div className="space-y-2">
                <h2 className="text-xl font-display font-semibold text-slate-900">
                  Login Petugas Klinik
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Masuk menggunakan akun Google petugas untuk membuka loket
                  panggilan hari ini.
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
                >
                  <AlertCircle
                    className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="button"
                onClick={onLogin}
                disabled={isSigningIn}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                {isSigningIn ? 'Menghubungkan akun...' : 'Masuk dengan Google'}
              </button>

              <p className="text-xs text-slate-500 leading-relaxed border-t border-slate-100 pt-4">
                Akses dibatasi untuk petugas terautentikasi. Perubahan nomor
                panggilan langsung dicatat ke server klinik.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
