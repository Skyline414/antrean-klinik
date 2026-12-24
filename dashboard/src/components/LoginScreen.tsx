import { useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, LogIn } from 'lucide-react';

interface LoginScreenProps {
  onLogin: (username: string, password: string) => Promise<void>;
  isSigningIn: boolean;
  errorMessage: string | null;
}

export function LoginScreen({
  onLogin,
  isSigningIn,
  errorMessage,
}: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password || isSigningIn) return;
    await onLogin(username.trim(), password);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Antrean Klinik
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
                Dashboard Petugas untuk Mengelola Panggilan Antrean Klinik
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Masuk menggunakan akun petugas klinik untuk memanggil nomor
                antrean aktif, memperbarui status panggilan langsung ke server,
                dan memantau daftar pasien berikutnya.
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
                  Setiap panggilan tersimpan di backend FastAPI dan disiarkan
                  real-time.
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Daftar Berikutnya
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Pantau antrean menunggu beserta estimasi waktu panggil di
                  bawahnya.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="bg-white border border-slate-200 rounded-xl p-8 space-y-5"
            >
              <div className="space-y-1.5">
                <h2 className="text-xl font-display font-semibold text-slate-900">
                  Login Petugas Klinik
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Masukkan username dan password petugas untuk membuka loket
                  panggilan.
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

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="username-input"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Username Petugas
                  </label>
                  <input
                    id="username-input"
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: admin"
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="password-input"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="password-input"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password"
                      className="w-full h-10 pl-3 pr-10 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? 'Sembunyikan password'
                          : 'Tampilkan password'
                      }
                      className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSigningIn || !username.trim() || !password}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                {isSigningIn ? 'Memverifikasi...' : 'Masuk ke Dashboard'}
              </button>

              <p className="text-xs text-slate-500 leading-relaxed border-t border-slate-100 pt-4">
                Akun default backend: username{' '}
                <span className="font-mono font-semibold text-slate-700">
                  admin
                </span>{' '}
                / password{' '}
                <span className="font-mono font-semibold text-slate-700">
                  admin123
                </span>
                .
              </p>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
