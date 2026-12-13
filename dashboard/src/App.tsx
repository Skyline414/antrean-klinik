import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  AlertCircle,
  LogOut,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ActiveQueuePanel } from './components/ActiveQueuePanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { UpcomingQueueTable } from './components/UpcomingQueueTable';
import { announceQueueNumber } from './lib/audio';
import { auth, googleProvider } from './lib/firebase';
import {
  addQueueTicketOnServer,
  callNextNumberOnServer,
  callSpecificTicketOnServer,
  ensureStaffAndClinicInitialized,
  formatQueueCode,
  resetDailyQueueOnServer,
  seedSampleTicketsOnServer,
  skipQueueTicketOnServer,
  subscribeClinicQueue,
  subscribeQueueItems,
  updateClinicConfigOnServer,
} from './services/queueService';
import type { ClinicQueue, QueueTicket } from './types/queue';

function ClinicStaffDashboard() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [clinicReady, setClinicReady] = useState(false);
  const [clinic, setClinic] = useState<ClinicQueue | null>(null);
  const [tickets, setTickets] = useState<QueueTicket[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);

  const [isCalling, setIsCalling] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [clinicNameInput, setClinicNameInput] = useState('');
  const [counterNameInput, setCounterNameInput] = useState('');
  const [prefixInput, setPrefixInput] = useState('A');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setClinicReady(false);
        setClinic(null);
        setTickets([]);
        setIsLoadingData(false);
        return;
      }

      setIsLoadingData(true);
      setActionError(null);
      try {
        await ensureStaffAndClinicInitialized(
          nextUser.uid,
          nextUser.displayName || nextUser.email || 'Petugas Klinik'
        );
        setClinicReady(true);
      } catch (error) {
        setActionError(
          error instanceof Error
            ? 'Gagal menyiapkan ruang loket di server.'
            : 'Terjadi kesalahan inisialisasi loket.'
        );
        setIsLoadingData(false);
      }
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user?.uid || !clinicReady) return;

    const uid = user.uid;
    let clinicLoaded = false;
    let ticketsLoaded = false;

    const checkReady = () => {
      if (clinicLoaded && ticketsLoaded) {
        setIsLoadingData(false);
      }
    };

    const unsubClinic = subscribeClinicQueue(
      uid,
      (data) => {
        setClinic(data);
        if (data) {
          setClinicNameInput(data.clinicName);
          setCounterNameInput(data.counterName);
          setPrefixInput(data.prefix);
        }
        clinicLoaded = true;
        checkReady();
      },
      (err) => {
        setActionError(err.message);
        setIsLoadingData(false);
      }
    );

    const unsubTickets = subscribeQueueItems(
      uid,
      (rows) => {
        setTickets(rows);
        ticketsLoaded = true;
        checkReady();
      },
      (err) => {
        setActionError(err.message);
        setIsLoadingData(false);
      }
    );

    return () => {
      unsubClinic();
      unsubTickets();
    };
  }, [authReady, user?.uid, clinicReady]);

  useEffect(() => {
    if (!feedbackMessage) return;
    const timer = window.setTimeout(() => setFeedbackMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [feedbackMessage]);

  const activeCalledTicket = useMemo(
    () => tickets.find((t) => t.status === 'called') || null,
    [tickets]
  );

  const waitingTickets = useMemo(
    () => tickets.filter((t) => t.status === 'waiting'),
    [tickets]
  );

  const nextWaitingTicket = waitingTickets[0] || null;

  const nextAutoCode = useMemo(() => {
    if (!clinic) return 'A-001';
    const nextNum = Math.max(clinic.currentNumber + 1, clinic.nextTicketNumber);
    return formatQueueCode(clinic.prefix, nextNum);
  }, [clinic]);

  const handleLogin = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg =
        error instanceof Error && error.message.includes('popup-closed-by-user')
          ? 'Login dibatalkan sebelum selesai. Silakan coba lagi.'
          : 'Gagal masuk dengan Google. Pastikan pop-up diizinkan di browser.';
      setAuthError(msg);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    setActionError(null);
    await signOut(auth);
  };

  const staffName = user?.displayName || user?.email || 'Petugas Klinik';

  const handleCallNext = async () => {
    if (!user?.uid || isCalling) return;
    setActionError(null);
    setIsCalling(true);
    try {
      const result = await callNextNumberOnServer(
        user.uid,
        staffName,
        activeCalledTicket?.id || null,
        nextWaitingTicket?.id || null
      );
      announceQueueNumber(
        result.code,
        clinic?.counterName || 'Loket 1',
        soundEnabled
      );
      setFeedbackMessage(
        `Nomor ${result.code} berhasil dipanggil dan diperbarui ke server.`
      );
    } catch {
      setActionError('Gagal memperbarui nomor panggilan ke server.');
    } finally {
      setIsCalling(false);
    }
  };

  const handleRepeatCall = () => {
    if (!clinic || clinic.currentNumber <= 0) return;
    announceQueueNumber(clinic.currentCode, clinic.counterName, soundEnabled);
    setFeedbackMessage(`Memanggil ulang nomor ${clinic.currentCode}.`);
  };

  const handleCallSpecific = async (ticketId: string) => {
    if (!user?.uid || isBusy) return;
    setActionError(null);
    setIsBusy(true);
    try {
      const result = await callSpecificTicketOnServer(
        user.uid,
        staffName,
        activeCalledTicket?.id || null,
        ticketId
      );
      announceQueueNumber(
        result.code,
        clinic?.counterName || 'Loket 1',
        soundEnabled
      );
      setFeedbackMessage(`Nomor ${result.code} dipanggil ke loket.`);
    } catch {
      setActionError('Gagal memanggil nomor antrian tersebut.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSkipTicket = async (ticketId: string) => {
    if (!user?.uid || isBusy) return;
    setActionError(null);
    setIsBusy(true);
    try {
      await skipQueueTicketOnServer(user.uid, ticketId);
      setFeedbackMessage('Nomor antrian dilewati.');
    } catch {
      setActionError('Gagal melewati nomor antrian.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddTicket = async (input: {
    patientLabel: string;
    serviceUnit: string;
    notes: string;
  }) => {
    if (!user?.uid) return;
    setActionError(null);
    try {
      const code = await addQueueTicketOnServer(user.uid, staffName, input);
      setFeedbackMessage(`Pasien didaftarkan dengan nomor ${code}.`);
    } catch {
      setActionError('Gagal menambahkan pasien ke daftar antrian.');
    }
  };

  const handleSeedSamples = async () => {
    if (!user?.uid || isBusy) return;
    setActionError(null);
    setIsBusy(true);
    try {
      await seedSampleTicketsOnServer(user.uid, staffName);
      setFeedbackMessage('6 pasien contoh berhasil ditambahkan ke antrian.');
    } catch {
      setActionError('Gagal mengisi antrian contoh ke server.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!user?.uid || isBusy) return;
    setActionError(null);
    setIsBusy(true);
    try {
      await updateClinicConfigOnServer(user.uid, staffName, {
        clinicName: clinicNameInput,
        counterName: counterNameInput,
        prefix: prefixInput,
      });
      setShowSettings(false);
      setFeedbackMessage('Pengaturan loket disimpan ke server.');
    } catch {
      setActionError('Gagal menyimpan pengaturan loket.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleResetDaily = async () => {
    if (!user?.uid || isBusy) return;
    setActionError(null);
    setIsBusy(true);
    try {
      await resetDailyQueueOnServer(
        user.uid,
        staffName,
        tickets.map((t) => t.id)
      );
      setConfirmReset(false);
      setFeedbackMessage('Antrian hari ini berhasil direset ke nomor awal.');
    } catch {
      setActionError('Gagal mereset antrian.');
    } finally {
      setIsBusy(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-500 font-medium">
          Memeriksa sesi petugas...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onLogin={() => void handleLogin()}
        isSigningIn={isSigningIn}
        errorMessage={authError}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              Antrian Klinik
            </span>
            <span aria-hidden="true" className="text-slate-300 hidden sm:inline">
              /
            </span>
            <span className="text-sm text-slate-500 truncate hidden sm:inline">
              {clinic?.counterName || 'Poli Umum · Loket 1'}
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="text-sm font-medium text-slate-700 truncate max-w-[160px] hidden sm:inline">
              {staffName}
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h1 className="text-xl font-display font-semibold text-slate-900">
              {clinic?.clinicName || 'Klinik Pratama Sehat'}
            </h1>
            <p className="text-sm text-slate-500">
              Panel pemanggilan antrian petugas loket
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowSettings((prev) => !prev);
                setConfirmReset(false);
              }}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Atur Loket
            </button>

            {confirmReset ? (
              <div className="inline-flex items-center gap-1.5 bg-white border border-red-200 rounded-lg px-2.5 py-1">
                <span className="text-xs text-red-700 font-medium whitespace-nowrap">
                  Reset semua?
                </span>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleResetDaily()}
                  className="px-2 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer whitespace-nowrap"
                >
                  Ya, Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(true);
                  setShowSettings(false);
                }}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset Antrian
              </button>
            )}
          </div>
        </div>

        {showSettings && (
          <form
            onSubmit={(e) => void handleSaveSettings(e)}
            className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
          >
            <div className="sm:col-span-5 space-y-1">
              <label
                htmlFor="clinic-name-input"
                className="block text-xs font-medium text-slate-700"
              >
                Nama Klinik
              </label>
              <input
                id="clinic-name-input"
                type="text"
                required
                maxLength={100}
                value={clinicNameInput}
                onChange={(e) => setClinicNameInput(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="sm:col-span-4 space-y-1">
              <label
                htmlFor="counter-name-input"
                className="block text-xs font-medium text-slate-700"
              >
                Nama Poli / Loket
              </label>
              <input
                id="counter-name-input"
                type="text"
                required
                maxLength={60}
                value={counterNameInput}
                onChange={(e) => setCounterNameInput(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="sm:col-span-1 space-y-1">
              <label
                htmlFor="prefix-input"
                className="block text-xs font-medium text-slate-700"
              >
                Kode
              </label>
              <input
                id="prefix-input"
                type="text"
                required
                maxLength={5}
                value={prefixInput}
                onChange={(e) =>
                  setPrefixInput(
                    e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                  )
                }
                className="w-full h-9 px-2.5 text-sm font-mono uppercase bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="sm:col-span-2 flex items-center gap-2">
              <button
                type="submit"
                disabled={isBusy}
                className="flex-1 h-9 px-3 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Simpan
              </button>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                aria-label="Tutup pengaturan"
                className="h-9 w-9 inline-flex items-center justify-center text-slate-500 hover:text-slate-800 border border-slate-200 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {actionError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionError(null)}
              aria-label="Tutup peringatan"
              className="text-red-600 hover:text-red-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {feedbackMessage && !actionError && (
          <div
            role="status"
            className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs font-medium text-teal-800"
          >
            {feedbackMessage}
          </div>
        )}

        <ActiveQueuePanel
          clinic={clinic}
          nextWaitingTicket={nextWaitingTicket}
          waitingCount={waitingTickets.length}
          isLoading={isLoadingData}
          isCalling={isCalling}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled((prev) => !prev)}
          onCallNext={() => void handleCallNext()}
          onRepeatCall={handleRepeatCall}
          nextAutoCode={nextAutoCode}
        />

        <UpcomingQueueTable
          waitingTickets={waitingTickets}
          isLoading={isLoadingData}
          isBusy={isBusy || isCalling}
          onCallSpecific={(ticketId) => void handleCallSpecific(ticketId)}
          onSkipTicket={(ticketId) => void handleSkipTicket(ticketId)}
          onAddTicket={handleAddTicket}
          onSeedSamples={handleSeedSamples}
        />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ClinicStaffDashboard />
    </ErrorBoundary>
  );
}
